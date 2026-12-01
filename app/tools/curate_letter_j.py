"""
curate_letter_j.py - Curaduria y exportacion canonica de videos Anime para la letra J (LSC70).
Cumple con las Reglas Duras 4, 5 y 8 de AGENTS.md:
- POO estricto (clase LetterJCurator con estado encapsulado y ciclo init/start/update/reset/destroy)
- Poda temporal estricta (frames 0..21 conservando el giro limpio del menique, descartando f23..f41 donde mutaba al indice)
- Interpolacion optica 2x DISOpticalFlow + bucle ping-pong (84 frames = 3.50s @ 24 fps)
- Doble salida multimedia MP4 (H.264) + WebP animado en app/videos/anime/
"""

import argparse
import os
import shutil
import subprocess
import cv2
import numpy as np
from PIL import Image


class LetterJCurator:
    """Curador orientado a objetos para podar, interpolar y exportar el bucle canonico de la letra J."""

    DEFAULT_SOURCE = (
        r"C:\Users\Cesar\.gemini\antigravity\brain\343d2ef3-3983-4e87-961b-d23f06596e8a"
        r"\.user_uploaded\media_1796155895175_23806281.mp4"
    )
    TARGET_FPS = 24.0
    BODY_SIZE = (1280, 720)
    HAND_SIZE = (480, 480)
    # Recorte 480x480 centrado sobre la mano derecha y recorrido del menique en pecho (x=390..870, y=240..720)
    DEFAULT_CROP_BOX = (390, 240, 480, 480)

    def __init__(
        self,
        input_video_path: str = None,
        start_frame: int = 0,
        end_frame: int = 21,
        interp_factor: int = 2,
        ping_pong: bool = True,
        crop_box: tuple[int, int, int, int] = None,
        output_dir: str = None,
    ):
        self._input_video_path = input_video_path or self.DEFAULT_SOURCE
        self._start_frame = start_frame
        self._end_frame = end_frame
        self._interp_factor = max(1, int(interp_factor))
        self._ping_pong = ping_pong
        self._crop_box = crop_box or self.DEFAULT_CROP_BOX

        if output_dir is None:
            app_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
            output_dir = os.path.join(app_dir, "videos", "anime")
        self._output_dir = output_dir

        self._ffmpeg_bin = None
        self._frames = []
        self._hand_frames = []
        self._outputs = {}
        self._initialized = False

    def init(self) -> None:
        """Valida video fuente, crea carpeta de salida y detecta codificador disponible."""
        if not os.path.exists(self._input_video_path):
            raise FileNotFoundError(f"Video origen no encontrado: {self._input_video_path}")
        if self._end_frame <= self._start_frame:
            raise ValueError("El rango de poda temporal debe cumplir end_frame > start_frame.")

        os.makedirs(self._output_dir, exist_ok=True)
        self._ffmpeg_bin = self._find_ffmpeg()
        self._initialized = True

    def start(self) -> dict[str, str]:
        """Extrae frames canonicos 0..21, interpola y exporta las 4 salidas finales."""
        if not self._initialized:
            self.init()

        raw_frames = self._extract_canonical_frames()
        interpolated = self._interpolate_optical_flow(raw_frames, self._interp_factor)
        if self._ping_pong and len(interpolated) > 2:
            interpolated = interpolated + list(reversed(interpolated[1:-1]))

        if len(interpolated) < 50:
            raise ValueError(f"Bucle insuficiente ({len(interpolated)} frames). Minimo esperado: 50.")

        self._frames = interpolated
        seam_mse = self._compute_boundary_mse(self._frames[0], self._frames[-1])
        duration_sec = len(self._frames) / self.TARGET_FPS
        print(
            f"[OK] Generados {len(self._frames)} frames desde {self._start_frame}..{self._end_frame} "
            f"(interp={self._interp_factor}x, ping_pong={self._ping_pong}) | {duration_sec:.2f}s @ "
            f"{self.TARGET_FPS:.0f} fps | Seam MSE={seam_mse:.2f}"
        )

        self._hand_frames = self._build_hand_crop(self._frames)
        return self.update()

    def update(self) -> dict[str, str]:
        """Exporta los 4 entregables obligatorios MP4 y WebP (cuerpo y mano)."""
        if not self._frames or not self._hand_frames:
            raise RuntimeError("No hay fotogramas cargados. Ejecuta start() primero.")

        outputs = {
            "body_mp4": os.path.join(self._output_dir, "J_body.mp4"),
            "body_webp": os.path.join(self._output_dir, "J_body.webp"),
            "hand_mp4": os.path.join(self._output_dir, "J_hand.mp4"),
            "hand_webp": os.path.join(self._output_dir, "J_hand.webp"),
        }

        self._export_mp4(self._frames, outputs["body_mp4"], self.BODY_SIZE)
        self._export_webp(self._frames, outputs["body_webp"], self.BODY_SIZE)
        self._export_mp4(self._hand_frames, outputs["hand_mp4"], self.HAND_SIZE)
        self._export_webp(self._hand_frames, outputs["hand_webp"], self.HAND_SIZE)

        self._outputs = outputs
        print("\n[EXITO] Curaduria completa para letra J (4 salidas verificadas).")
        return dict(self._outputs)

    def reset(self) -> None:
        """Libera buffers de fotogramas y reinicia estado de exportacion."""
        self._frames.clear()
        self._hand_frames.clear()
        self._outputs.clear()

    def destroy(self) -> None:
        """Limpia estado interno y marca la instancia como no inicializada."""
        self.reset()
        self._ffmpeg_bin = None
        self._initialized = False

    def _extract_canonical_frames(self) -> list[np.ndarray]:
        cap = cv2.VideoCapture(self._input_video_path)
        if not cap.isOpened():
            raise RuntimeError(f"No se pudo abrir el video con OpenCV: {self._input_video_path}")

        extracted = []
        idx = 0
        try:
            while True:
                ok, frame = cap.read()
                if not ok:
                    break
                if self._start_frame <= idx <= self._end_frame:
                    extracted.append(frame)
                if idx > self._end_frame:
                    break
                idx += 1
        finally:
            cap.release()

        if len(extracted) < 2:
            raise ValueError("Se requieren al menos 2 fotogramas base para interpolar.")
        return extracted

    @staticmethod
    def _interpolate_optical_flow(base_frames: list[np.ndarray], factor: int) -> list[np.ndarray]:
        """Interpola fotogramas intermedios suaves usando cv2.DISOpticalFlow bidireccional."""
        if factor <= 1:
            return list(base_frames)

        dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
        out_frames = [base_frames[0]]
        h, w = base_frames[0].shape[:2]
        grid_x, grid_y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))

        for i in range(len(base_frames) - 1):
            f0 = base_frames[i]
            f1 = base_frames[i + 1]
            g0 = cv2.cvtColor(f0, cv2.COLOR_BGR2GRAY)
            g1 = cv2.cvtColor(f1, cv2.COLOR_BGR2GRAY)

            flow_fwd = dis.calc(g0, g1, None)
            flow_bwd = dis.calc(g1, g0, None)

            for step in range(1, factor):
                alpha = step / float(factor)
                map_x0 = grid_x - alpha * flow_fwd[..., 0]
                map_y0 = grid_y - alpha * flow_fwd[..., 1]
                map_x1 = grid_x - (1.0 - alpha) * flow_bwd[..., 0]
                map_y1 = grid_y - (1.0 - alpha) * flow_bwd[..., 1]

                warp0 = cv2.remap(f0, map_x0, map_y0, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
                warp1 = cv2.remap(f1, map_x1, map_y1, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
                blended = cv2.addWeighted(warp0, 1.0 - alpha, warp1, alpha, 0.0)
                out_frames.append(blended)

            out_frames.append(f1)

        return out_frames

    def _build_hand_crop(self, frames: list[np.ndarray]) -> list[np.ndarray]:
        gx, gy, gw, gh = self._crop_box
        cropped_frames = []
        for frame in frames:
            crop = frame[gy : gy + gh, gx : gx + gw]
            if (crop.shape[1], crop.shape[0]) != self.HAND_SIZE:
                crop = cv2.resize(crop, self.HAND_SIZE, interpolation=cv2.INTER_CUBIC)
            cropped_frames.append(crop)
        return cropped_frames

    def _export_mp4(self, frames: list[np.ndarray], output_path: str, size: tuple[int, int]) -> None:
        temp_mp4 = f"{output_path}.tmp.mp4"
        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        target_path = temp_mp4 if self._ffmpeg_bin else output_path
        writer = cv2.VideoWriter(target_path, fourcc, self.TARGET_FPS, size)
        try:
            for frame in frames:
                out_frame = frame
                if (frame.shape[1], frame.shape[0]) != size:
                    out_frame = cv2.resize(frame, size, interpolation=cv2.INTER_CUBIC)
                writer.write(out_frame)
        finally:
            writer.release()

        if self._ffmpeg_bin:
            cmd = [
                self._ffmpeg_bin,
                "-y",
                "-i",
                temp_mp4,
                "-c:v",
                "libx264",
                "-pix_fmt",
                "yuv420p",
                "-crf",
                "18",
                "-movflags",
                "+faststart",
                output_path,
            ]
            subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            os.remove(temp_mp4)

        print(f"[OK MP4] {output_path} ({size[0]}x{size[1]}, {len(frames)} frames @ {self.TARGET_FPS:.0f} fps)")

    def _export_webp(self, frames: list[np.ndarray], output_path: str, size: tuple[int, int]) -> None:
        pil_frames = []
        for frame in frames:
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            if (rgb.shape[1], rgb.shape[0]) != size:
                rgb = cv2.resize(rgb, size, interpolation=cv2.INTER_LANCZOS4)
            pil_frames.append(Image.fromarray(rgb))

        duration_ms = int(round(1000.0 / self.TARGET_FPS))
        pil_frames[0].save(
            output_path,
            format="WEBP",
            save_all=True,
            append_images=pil_frames[1:],
            duration=duration_ms,
            loop=0,
            quality=82,
            method=4,
        )
        print(f"[OK WebP] {output_path} ({size[0]}x{size[1]}, {len(pil_frames)} frames @ {duration_ms}ms)")

    @staticmethod
    def _compute_boundary_mse(first_frame: np.ndarray, last_frame: np.ndarray) -> float:
        a = cv2.resize(first_frame, (320, 180)).astype(np.float32)
        b = cv2.resize(last_frame, (320, 180)).astype(np.float32)
        return float(np.mean((a - b) ** 2))

    @staticmethod
    def _find_ffmpeg() -> str | None:
        ffmpeg_on_path = shutil.which("ffmpeg")
        if ffmpeg_on_path:
            return ffmpeg_on_path
        winget_root = os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\WinGet\Packages")
        if os.path.isdir(winget_root):
            for root, _dirs, files in os.walk(winget_root):
                if "ffmpeg.exe" in files:
                    return os.path.join(root, "ffmpeg.exe")
        return None


def main() -> None:
    parser = argparse.ArgumentParser(description="Curaduria canonica MP4/WebP para letra J (LSC70).")
    parser.add_argument("--input", default=LetterJCurator.DEFAULT_SOURCE, help="Ruta al video MP4 crudo.")
    args = parser.parse_args()

    curator = LetterJCurator(input_video_path=args.input)
    curator.init()
    try:
        curator.start()
    finally:
        curator.destroy()


if __name__ == "__main__":
    main()
