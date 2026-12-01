"""
Curador OOP para la letra Z (LSC70) - Proyecto Manitas / EXIS.

Lee el video Anime IA validado cuadro a cuadro para la letra Z (trazo dinamico
de 3 segmentos en zigzag con dos dedos juntos), realiza la poda temporal
canonica conservando la pose inicial nitida, la trayectoria completa y el
cierre limpio hacia el fin de la estela (sin ping-pong inverso para no borrar
la trayectoria), recorta la vista de mano (480x480) y exporta los 4 entregables
canonicos (MP4 H.264 + WebP animado a 24 fps) en app/videos/anime/.
"""

from __future__ import annotations

import os
import subprocess
from pathlib import Path
from typing import Optional

import cv2
import numpy as np
from PIL import Image


class LetterZCurator:
    """Curador orientado a objetos para la letra Z en LSC70."""

    DEFAULT_SOURCE = (
        r"C:\Users\Cesar\.gemini\antigravity\brain"
        r"\343d2ef3-3983-4e87-961b-d23f06596e8a\.user_uploaded"
        r"\media_1796161459788_2144e06d.mp4"
    )
    TARGET_FPS = 24.0
    BODY_SIZE = (1280, 720)
    HAND_SIZE = (480, 480)
    DEFAULT_CROP_BOX = (385, 240, 480, 480)

    def __init__(
        self,
        input_video_path: Optional[str] = None,
        start_frame: int = 4,
        end_frame: int = 71,
        ping_pong: bool = False,
        crop_box: Optional[tuple[int, int, int, int]] = None,
        output_dir: Optional[str] = None,
    ) -> None:
        self._input_path = Path(input_video_path or self.DEFAULT_SOURCE)
        self._start_frame = start_frame
        self._end_frame = end_frame
        self._ping_pong = ping_pong
        self._crop_box = crop_box or self.DEFAULT_CROP_BOX

        repo_root = Path(__file__).resolve().parents[2]
        self._output_dir = Path(output_dir) if output_dir else repo_root / "app" / "videos" / "anime"

        self._raw_frames: list[np.ndarray] = []
        self._curated_frames: list[np.ndarray] = []
        self._temp_files: list[Path] = []
        self._initialized = False

    def init(self) -> None:
        """Carga los cuadros del video fuente y valida parametros."""
        if not self._input_path.exists():
            raise FileNotFoundError(f"No se encontro el video fuente: {self._input_path}")

        self._output_dir.mkdir(parents=True, exist_ok=True)
        self._raw_frames = self._read_video_frames(self._input_path)
        if not self._raw_frames:
            raise RuntimeError(f"El video no contiene fotogramas legibles: {self._input_path}")

        if not (0 <= self._start_frame <= self._end_frame < len(self._raw_frames)):
            raise ValueError(
                f"Rango de poda invalido ({self._start_frame}..{self._end_frame}) "
                f"para {len(self._raw_frames)} fotogramas."
            )

        self._curated_frames = self._build_canonical_sequence()
        self._initialized = True

    def start(self) -> dict[str, str]:
        """Ejecuta el pipeline completo de poda, recorte y exportacion."""
        if not self._initialized:
            self.init()
        return self.update()

    def update(self) -> dict[str, str]:
        """Exporta Z_body.{mp4,webp} y Z_hand.{mp4,webp} con la secuencia curada."""
        if not self._curated_frames:
            raise RuntimeError("No hay fotogramas curados. Ejecuta init() primero.")

        body_frames = [self._resize_body(frame) for frame in self._curated_frames]
        hand_frames = [self._crop_hand(frame) for frame in self._curated_frames]

        outputs = {
            "body_mp4": str(self._output_dir / "Z_body.mp4"),
            "body_webp": str(self._output_dir / "Z_body.webp"),
            "hand_mp4": str(self._output_dir / "Z_hand.mp4"),
            "hand_webp": str(self._output_dir / "Z_hand.webp"),
        }

        self._export_mp4(body_frames, Path(outputs["body_mp4"]), self.BODY_SIZE)
        self._export_webp(body_frames, Path(outputs["body_webp"]))
        self._export_mp4(hand_frames, Path(outputs["hand_mp4"]), self.HAND_SIZE)
        self._export_webp(hand_frames, Path(outputs["hand_webp"]))

        seam_mse = self._compute_seam_mse(body_frames[0], body_frames[-1])
        duration_sec = len(body_frames) / self.TARGET_FPS
        print(
            f"[LetterZCurator] Exportados {len(body_frames)} frames "
            f"({duration_sec:.2f}s @ {self.TARGET_FPS:.0f} fps), "
            f"Seam MSE={seam_mse:.2f}"
        )
        return outputs

    def reset(self) -> None:
        """Limpia buffers y temporales manteniendo la configuracion."""
        self._cleanup_temp_files()
        self._raw_frames.clear()
        self._curated_frames.clear()
        self._initialized = False

    def destroy(self) -> None:
        """Libera recursos y archivos temporales."""
        self.reset()

    def _read_video_frames(self, path: Path) -> list[np.ndarray]:
        capture = cv2.VideoCapture(str(path))
        frames: list[np.ndarray] = []
        try:
            while True:
                ok, frame = capture.read()
                if not ok:
                    break
                frames.append(frame)
        finally:
            capture.release()
        return frames

    def _build_canonical_sequence(self) -> list[np.ndarray]:
        segment = self._raw_frames[self._start_frame : self._end_frame + 1]
        if not self._ping_pong or len(segment) < 3:
            return list(segment)
        reverse_tail = list(reversed(segment[1:-1]))
        return list(segment) + reverse_tail

    def _resize_body(self, frame_bgr: np.ndarray) -> np.ndarray:
        if (frame_bgr.shape[1], frame_bgr.shape[0]) == self.BODY_SIZE:
            return frame_bgr
        return cv2.resize(frame_bgr, self.BODY_SIZE, interpolation=cv2.INTER_AREA)

    def _crop_hand(self, frame_bgr: np.ndarray) -> np.ndarray:
        x, y, width, height = self._crop_box
        frame_h, frame_w = frame_bgr.shape[:2]
        x = max(0, min(x, frame_w - width))
        y = max(0, min(y, frame_h - height))
        cropped = frame_bgr[y : y + height, x : x + width]
        if (cropped.shape[1], cropped.shape[0]) != self.HAND_SIZE:
            cropped = cv2.resize(cropped, self.HAND_SIZE, interpolation=cv2.INTER_AREA)
        return cropped

    def _export_mp4(
        self,
        frames_bgr: list[np.ndarray],
        output_path: Path,
        size: tuple[int, int],
    ) -> None:
        temp_mp4 = output_path.with_suffix(".tmp.mp4")
        self._temp_files.append(temp_mp4)

        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        writer = cv2.VideoWriter(str(temp_mp4), fourcc, self.TARGET_FPS, size)
        try:
            for frame in frames_bgr:
                writer.write(frame)
        finally:
            writer.release()

        cmd = [
            "ffmpeg",
            "-y",
            "-i",
            str(temp_mp4),
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-crf",
            "18",
            "-movflags",
            "+faststart",
            str(output_path),
        ]
        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            raise RuntimeError(f"ffmpeg fallo exportando {output_path.name}: {result.stderr}")

        if temp_mp4.exists():
            os.remove(temp_mp4)
            if temp_mp4 in self._temp_files:
                self._temp_files.remove(temp_mp4)

    def _export_webp(self, frames_bgr: list[np.ndarray], output_path: Path) -> None:
        pil_frames = [
            Image.fromarray(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)) for frame in frames_bgr
        ]
        duration_ms = int(round(1000.0 / self.TARGET_FPS))
        pil_frames[0].save(
            str(output_path),
            format="WEBP",
            save_all=True,
            append_images=pil_frames[1:],
            duration=duration_ms,
            loop=0,
            quality=82,
            method=4,
        )

    def _compute_seam_mse(self, first_bgr: np.ndarray, last_bgr: np.ndarray) -> float:
        diff = first_bgr.astype(np.float32) - last_bgr.astype(np.float32)
        return float(np.mean(diff * diff))

    def _cleanup_temp_files(self) -> None:
        for temp_path in list(self._temp_files):
            if temp_path.exists():
                os.remove(temp_path)
        self._temp_files.clear()


if __name__ == "__main__":
    curator = LetterZCurator()
    try:
        exported = curator.start()
        for key, path in exported.items():
            print(f"  - {key}: {path}")
    finally:
        curator.destroy()
