/**
 * Manitas · Proyecto EXIS
 * finger-feedback-engine.js - Evaluación geométrica LSC70 de letras nuevas y
 * diagnóstico granular dedo a dedo ("Tu mano vs. Sol") para las 24 letras.
 */

class FingerFeedbackEngine {
  static FINGER_LABELS = {
    thumb: 'Pulgar',
    index: 'Índice',
    middle: 'Medio',
    ring: 'Anular',
    pinky: 'Meñique'
  };

  static LETTER_PROFILES = {
    A: { thumb: 'extended', index: 'curled', middle: 'curled', ring: 'curled', pinky: 'curled' },
    B: { thumb: 'curled', index: 'extended', middle: 'extended', ring: 'extended', pinky: 'extended' },
    C: { thumb: 'curved', index: 'curved', middle: 'curved', ring: 'curved', pinky: 'curved' },
    D: { thumb: 'pinch', index: 'extended', middle: 'pinch', ring: 'curled', pinky: 'curled' },
    E: { thumb: 'curled', index: 'curved', middle: 'curved', ring: 'curved', pinky: 'curved' },
    F: { thumb: 'upright_close', index: 'extended', middle: 'curled', ring: 'curled', pinky: 'curled' },
    G: { thumb: 'curled', index: 'curled', middle: 'curled', ring: 'curled', pinky: 'curled' },
    H: { thumb: 'extended', index: 'extended', middle: 'curled', ring: 'curled', pinky: 'curled' },
    I: { thumb: 'curled', index: 'curled', middle: 'curled', ring: 'curled', pinky: 'extended' },
    J: { thumb: 'curled', index: 'curled', middle: 'curled', ring: 'curled', pinky: 'extended' },
    K: { thumb: 'cleft', index: 'extended', middle: 'extended', ring: 'curled', pinky: 'curled' },
    L: { thumb: 'extended', index: 'extended', middle: 'curled', ring: 'curled', pinky: 'curled' },
    M: { thumb: 'curled', index: 'down', middle: 'down', ring: 'down', pinky: 'curled' },
    N: { thumb: 'curled', index: 'down', middle: 'down', ring: 'curled', pinky: 'curled' },
    O: { thumb: 'pinch', index: 'pinch', middle: 'curved', ring: 'curved', pinky: 'curved' },
    P: { thumb: 'curled', index: 'curled', middle: 'down', ring: 'curled', pinky: 'curled' },
    Q: { thumb: 'pinch', index: 'pinch', middle: 'curled', ring: 'curled', pinky: 'curled' },
    R: { thumb: 'curled', index: 'extended', middle: 'extended', ring: 'curled', pinky: 'curled' },
    S: { thumb: 'curled', index: 'curled', middle: 'curled', ring: 'curled', pinky: 'curled' },
    T: { thumb: 'cleft', index: 'curled', middle: 'curled', ring: 'curled', pinky: 'curled' },
    U: { thumb: 'curled', index: 'extended', middle: 'curled', ring: 'curled', pinky: 'extended' },
    V: { thumb: 'curled', index: 'extended', middle: 'extended', ring: 'curled', pinky: 'curled' },
    W: { thumb: 'curled', index: 'extended', middle: 'extended', ring: 'extended', pinky: 'curled' },
    Z: { thumb: 'curled', index: 'extended', middle: 'curled', ring: 'curled', pinky: 'curled' }
  };

  #initialized = false;
  #lastDiagnostics = null;

  init() {
    this.#initialized = true;
    return this;
  }

  start() {
    if (!this.#initialized) this.init();
  }

  update(signId, lm) {
    if (!signId || !Array.isArray(lm) || lm.length < 21) return this.#lastDiagnostics;
    this.#lastDiagnostics = this.getFingerDiagnostics(signId, lm);
    return this.#lastDiagnostics;
  }

  reset() {
    this.#lastDiagnostics = null;
  }

  destroy() {
    this.reset();
    this.#initialized = false;
  }

  static #dist(p1, p2) {
    if (!p1 || !p2) return 0;
    return Math.hypot(p1.x - p2.x, p1.y - p2.y);
  }

  static extractFingerState(lm) {
    if (!Array.isArray(lm) || lm.length < 21) return null;
    const wrist = lm[0];
    const palmScale = Math.max(0.05, FingerFeedbackEngine.#dist(wrist, lm[9]));

    const fingerMetric = (mcpIdx, pipIdx, tipIdx) => {
      const dTipWrist = FingerFeedbackEngine.#dist(lm[tipIdx], wrist);
      const dPipWrist = FingerFeedbackEngine.#dist(lm[pipIdx], wrist);
      const dTipMcp = FingerFeedbackEngine.#dist(lm[tipIdx], lm[mcpIdx]);
      const dy = lm[tipIdx].y - lm[mcpIdx].y;
      const dx = lm[tipIdx].x - lm[mcpIdx].x;
      const spanRatio = dTipWrist / palmScale;
      const tipToPipRatio = dTipWrist / Math.max(0.01, dPipWrist);
      const extended = dTipWrist > dPipWrist * 1.08 && (dTipMcp / palmScale) > 0.48;
      const curled = !extended && (dTipWrist < dPipWrist * 1.06 || (dTipMcp / palmScale) < 0.56);
      const curved = !extended && (dTipMcp / palmScale) >= 0.34;
      const pointingDown = extended && dy > palmScale * 0.25;
      const pointingUp = extended && dy < -palmScale * 0.20;
      return {
        extended,
        curled,
        curved,
        pointingDown,
        pointingUp,
        dx,
        dy,
        ratio: dTipMcp / palmScale,
        spanRatio,
        tipToPipRatio
      };
    };

    const thumbTipToIndexMcp = FingerFeedbackEngine.#dist(lm[4], lm[5]) / palmScale;
    const thumbTipToMidMcp = FingerFeedbackEngine.#dist(lm[4], lm[9]) / palmScale;
    const thumbToIndexPipRatio = FingerFeedbackEngine.#dist(lm[4], lm[6]) / palmScale;
    const thumbToMiddlePipRatio = FingerFeedbackEngine.#dist(lm[4], lm[10]) / palmScale;
    const thumbExtended = thumbTipToIndexMcp > 0.55 && FingerFeedbackEngine.#dist(lm[4], wrist) > FingerFeedbackEngine.#dist(lm[2], wrist) * 1.05;
    const thumbUprightClose = lm[4].y < lm[2].y && thumbTipToIndexMcp <= 0.78 && FingerFeedbackEngine.#dist(lm[4], wrist) > FingerFeedbackEngine.#dist(lm[2], wrist) * 1.02;
    const thumbInCleft = thumbTipToMidMcp < 0.85 || thumbToIndexPipRatio < 0.72;
    const thumbBetweenIndexMid = thumbInCleft && lm[4].y <= Math.max(lm[6].y, lm[10].y) + palmScale * 0.22;
    const indexDownward = lm[8].y >= lm[5].y;
    const pinchIndexThumb = FingerFeedbackEngine.#dist(lm[4], lm[8]) / palmScale < 0.42;
    const pinchMiddleThumb = FingerFeedbackEngine.#dist(lm[4], lm[12]) / palmScale < 0.45;
    const index = { ...fingerMetric(5, 6, 8), pinch: pinchIndexThumb, downward: indexDownward };
    const middle = { ...fingerMetric(9, 10, 12), pinch: pinchMiddleThumb };
    const ring = fingerMetric(13, 14, 16);
    const pinky = fingerMetric(17, 18, 20);
    const indexMiddleSpread = FingerFeedbackEngine.#dist(lm[8], lm[12]) / palmScale;
    const middleRingSpread = FingerFeedbackEngine.#dist(lm[12], lm[16]) / palmScale;
    const indexMiddleJoined = index.extended && middle.extended && indexMiddleSpread < 0.36;

    return {
      palmScale,
      thumb: {
        extended: thumbExtended,
        curled: !thumbExtended,
        curved: thumbTipToIndexMcp >= 0.35 && thumbTipToIndexMcp <= 0.85,
        uprightClose: thumbUprightClose,
        inCleft: thumbInCleft,
        betweenIndexMid: thumbBetweenIndexMid,
        pinch: pinchIndexThumb || pinchMiddleThumb,
        pointingDown: false
      },
      index,
      middle,
      ring,
      pinky,
      thumbToIndexPipRatio,
      thumbToMiddlePipRatio,
      indexMiddleSpread,
      middleRingSpread,
      indexMiddleJoined
    };
  }

  #checkExpectedState(fingerKey, expected, state, signId = '') {
    const f = state[fingerKey];
    if (!f) return { ok: false, actual: 'curled', action: 'extend' };

    if (signId === 'Z' && fingerKey === 'middle') {
      if (state.middle.extended && state.indexMiddleJoined) {
        return { ok: true, actual: 'extended', action: 'ok' };
      }
      if (state.middle.extended && !state.indexMiddleJoined) {
        return { ok: false, actual: 'extended', action: 'bend' };
      }
      return { ok: true, actual: 'curled', action: 'ok' };
    }

    if (expected === 'extended') {
      return { ok: f.extended, actual: f.extended ? 'extended' : 'curled', action: f.extended ? 'ok' : 'extend' };
    }
    if (expected === 'curled') {
      return { ok: !f.extended, actual: f.extended ? 'extended' : 'curled', action: f.extended ? 'bend' : 'ok' };
    }
    if (expected === 'curved') {
      const ok = f.curved || !f.extended;
      return { ok, actual: f.extended ? 'extended' : 'curved', action: ok ? 'ok' : 'bend' };
    }
    if (expected === 'down') {
      return { ok: f.pointingDown, actual: f.pointingDown ? 'down' : (f.extended ? 'extended' : 'curled'), action: f.pointingDown ? 'ok' : 'extend' };
    }
    if (expected === 'upright_close') {
      const ok = f.uprightClose || f.extended;
      return { ok, actual: ok ? 'upright_close' : 'curled', action: ok ? 'ok' : 'extend' };
    }
    if (expected === 'cleft') {
      return { ok: f.inCleft, actual: f.inCleft ? 'cleft' : 'extended', action: f.inCleft ? 'ok' : 'bend' };
    }
    if (expected === 'pinch') {
      return { ok: f.pinch, actual: f.pinch ? 'pinch' : 'curved', action: f.pinch ? 'ok' : 'pinch' };
    }
    return { ok: true, actual: 'ok', action: 'ok' };
  }

  getFingerDiagnostics(signId, lm) {
    const sid = String(signId || '').toUpperCase();
    const profile = FingerFeedbackEngine.LETTER_PROFILES[sid];
    const state = FingerFeedbackEngine.extractFingerState(lm);
    if (!profile || !state) return null;

    const fingers = {};
    const toExtend = [];
    const toBend = [];
    const toPinch = [];
    let matchedCount = 0;

    for (const key of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      const expected = profile[key];
      const check = this.#checkExpectedState(key, expected, state, sid);
      fingers[key] = { expected, actual: check.actual, ok: check.ok, action: check.action };
      if (check.ok) {
        matchedCount++;
      } else if (check.action === 'extend') {
        toExtend.push(FingerFeedbackEngine.FINGER_LABELS[key]);
      } else if (check.action === 'bend') {
        toBend.push(FingerFeedbackEngine.FINGER_LABELS[key]);
      } else if (check.action === 'pinch') {
        toPinch.push(FingerFeedbackEngine.FINGER_LABELS[key]);
      }
    }

    let primaryHint = `¡Todos los dedos en posición para ${sid}!`;
    if (sid === 'T' && toBend.includes(FingerFeedbackEngine.FINGER_LABELS.thumb)) {
      primaryHint = 'Inserta el pulgar entre el índice y el medio';
    } else if (toPinch.length > 0) {
      primaryHint = `Junta ${toPinch.join(' y ')} formando aro`;
    } else if (toExtend.length > 0 && toBend.length > 0) {
      primaryHint = `Extiende ${toExtend.join(', ')} y dobla ${toBend.join(', ')}`;
    } else if (toExtend.length > 0) {
      primaryHint = ['M', 'N', 'P'].includes(sid)
        ? `Apunta hacia abajo: ${toExtend.join(', ')}`
        : `Extiende: ${toExtend.join(', ')}`;
    } else if (toBend.length > 0) {
      primaryHint = `Dobla: ${toBend.join(', ')}`;
    }

    const score = Math.round((matchedCount / 5) * 100);
    return { signId: sid, fingers, matchedCount, score, primaryHint };
  }

  #isBelowChestZone(lm, bodyAnchors) {
    const chestY = bodyAnchors && bodyAnchors.chest ? bodyAnchors.chest.y : null;
    return chestY !== null && lm[0].y > chestY + 0.28;
  }

  #validateDynamicLetterJ(lm, state, diagInfo, bodyAnchors = null) {
    if (!state.pinky.extended) {
      return {
        score: 42,
        hint: 'Extiende únicamente el dedo meñique para trazar la J',
        diag: '⚠️ Falta meñique extendido (J)',
        diagnostics: diagInfo
      };
    }
    if (state.index.extended || state.middle.extended || state.ring.extended) {
      return {
        score: 48,
        hint: 'Cierra índice, medio y anular en puño (solo meñique extendido)',
        diag: '⚠️ Solo meñique extendido (J)',
        diagnostics: diagInfo
      };
    }
    if (state.thumb.extended) {
      return {
        score: 52,
        hint: 'Recoge el pulgar sobre el puño (no hagas Y)',
        diag: '⚠️ Recoge el pulgar (J)',
        diagnostics: diagInfo
      };
    }
    if (this.#isBelowChestZone(lm, bodyAnchors)) {
      return {
        score: 55,
        hint: 'Eleva tu mano al pecho superior para trazar la J',
        diag: '⚠️ Sube la mano al pecho (J)',
        diagnostics: diagInfo
      };
    }
    const bonus = Math.abs(state.pinky.dx) >= Math.abs(state.pinky.dy) * 0.25 ? 7 : 3;
    return {
      score: Math.min(99, 92 + bonus),
      hint: '¡Excelente letra J LSC!',
      diag: `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`,
      diagnostics: diagInfo
    };
  }

  #validateDynamicLetterZ(lm, state, diagInfo, bodyAnchors = null) {
    if (!state.index.extended) {
      return {
        score: 42,
        hint: 'Extiende el dedo índice (o índice y medio juntos) para trazar la Z',
        diag: '⚠️ Falta índice extendido (Z)',
        diagnostics: diagInfo
      };
    }
    if (state.ring.extended || state.pinky.extended) {
      return {
        score: 48,
        hint: 'Cierra anular y meñique en puño para trazar la Z',
        diag: '⚠️ Cierra anular y meñique (Z)',
        diagnostics: diagInfo
      };
    }
    if (state.middle.extended && !state.indexMiddleJoined) {
      return {
        score: 52,
        hint: 'Junta índice y medio (no los abras en V) para trazar la Z',
        diag: '⚠️ Junta los dedos (parece V)',
        diagnostics: diagInfo
      };
    }
    if (state.thumb.extended) {
      return {
        score: 54,
        hint: 'Recoge el pulgar en la palma (no hagas L)',
        diag: '⚠️ Recoge el pulgar (Z)',
        diagnostics: diagInfo
      };
    }
    if (this.#isBelowChestZone(lm, bodyAnchors)) {
      return {
        score: 55,
        hint: 'Eleva tu mano frente al pecho para trazar la Z',
        diag: '⚠️ Sube la mano al pecho (Z)',
        diagnostics: diagInfo
      };
    }
    return {
      score: 96,
      hint: '¡Excelente letra Z LSC!',
      diag: `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`,
      diagnostics: diagInfo
    };
  }

  evaluateLetter(signId, lm, bodyAnchors = null) {
    const sid = String(signId || '').toUpperCase();
    const state = FingerFeedbackEngine.extractFingerState(lm);
    const diagInfo = this.getFingerDiagnostics(sid, lm);
    if (!state || !diagInfo) {
      return { score: 0, hint: 'Coloca tu mano frente a la cámara', diag: 'Sin datos de mano' };
    }

    if (sid === 'J') {
      return this.#validateDynamicLetterJ(lm, state, diagInfo, bodyAnchors);
    }
    if (sid === 'Z') {
      return this.#validateDynamicLetterZ(lm, state, diagInfo, bodyAnchors);
    }

    let bonus = 0;
    let penalty = 0;
    let extraHint = '';

    if (sid === 'F') {
      if (state.index.pointingUp && state.thumb.uprightClose && state.middle.curled && state.ring.curled && state.pinky.curled) {
        bonus += 10;
      } else if (!state.index.pointingUp) {
        penalty += 12;
        extraHint = 'Mantén el dedo índice vertical hacia arriba';
      }
      if (state.thumb.extended && !state.thumb.uprightClose) {
        penalty += 15;
        extraHint = 'Acerca el pulgar al índice (no lo abras en L)';
      }
    } else if (sid === 'G') {
      if (!state.thumb.extended && state.index.curled && state.middle.curled && state.ring.curled && state.pinky.curled) {
        bonus += 8;
      } else {
        penalty += 12;
        extraHint = 'Mantén el puño compacto con los 4 dedos y pulgar recogidos';
      }
    } else if (sid === 'H') {
      if (state.index.pointingUp && state.thumb.extended && state.middle.curled && state.ring.curled && state.pinky.curled) {
        bonus += 10;
      } else {
        penalty += 12;
        extraHint = state.middle.extended
          ? 'Dobla el dedo medio (solo índice arriba y pulgar al frente)'
          : 'Apunta el índice arriba y el pulgar al frente/lado';
      }
    } else if (sid === 'K') {
      if (state.indexMiddleSpread > 0.30 && state.thumb.inCleft && state.ring.curled && state.pinky.curled) {
        bonus += 10;
      } else {
        penalty += 15;
        extraHint = state.indexMiddleSpread <= 0.30
          ? 'Separa índice y medio en tijera lateral'
          : 'Coloca el pulgar entre índice y medio';
      }
    } else if (sid === 'M') {
      if (state.index.pointingDown && state.middle.pointingDown && state.ring.pointingDown && state.indexMiddleSpread > 0.18 && state.middleRingSpread > 0.18 && state.pinky.curled) {
        bonus += 10;
      } else {
        penalty += 12;
        extraHint = 'Separa los 3 dedos (índice, medio y anular) hacia abajo en tridente';
      }
    } else if (sid === 'N') {
      if (state.index.pointingDown && state.middle.pointingDown && state.indexMiddleSpread > 0.20 && state.ring.curled && state.pinky.curled) {
        bonus += 10;
      } else {
        penalty += 12;
        extraHint = state.ring.pointingDown
          ? 'Recoge el anular (solo 2 dedos abajo en N)'
          : 'Abre índice y medio hacia abajo en V invertida';
      }
    } else if (sid === 'P') {
      if (state.middle.pointingDown && state.index.curled && state.ring.curled && state.pinky.curled) {
        bonus += 8;
      } else {
        penalty += 12;
        extraHint = state.index.pointingDown
          ? 'Dobla el índice: deja solo el dedo medio colgando hacia abajo'
          : 'Apunta el dedo medio hacia abajo con la mano inclinada';
      }
    } else if (sid === 'Q') {
      if (state.index.pinch && state.middle.curled && state.ring.curled && state.pinky.curled) {
        bonus += 10;
      } else {
        penalty += 12;
        extraHint = 'Junta pulgar e índice en pinza cerrando los demás dedos';
      }
    } else if (sid === 'R') {
      if (state.index.pointingUp && state.middle.pointingUp && state.indexMiddleSpread < 0.34 && state.ring.curled && state.pinky.curled) {
        bonus += 10;
      } else {
        penalty += 12;
        extraHint = 'Cruza el dedo índice y el medio juntos hacia arriba';
      }
    } else if (sid === 'S') {
      if (!state.thumb.extended && state.thumbToMiddlePipRatio < 0.85 && state.index.curled && state.middle.curled && state.ring.curled && state.pinky.curled) {
        bonus += 8;
      } else {
        penalty += 12;
        extraHint = 'Cierra el puño firme con el pulgar doblado al frente';
      }
    } else if (sid === 'T') {
      if (state.thumb.betweenIndexMid && state.index.curled && state.middle.curled) {
        bonus += 10;
      } else if (state.thumb.inCleft && state.index.curled && state.middle.curled) {
        bonus += 8;
      }
      if (state.thumb.extended && !state.thumb.inCleft) {
        penalty += 15;
        extraHint = 'Inserta el pulgar entre el dedo índice y el medio';
      }
    } else if (sid === 'W') {
      if (state.index.pointingUp && state.middle.pointingUp && state.ring.pointingUp && state.indexMiddleSpread > 0.20 && state.middleRingSpread > 0.20 && state.pinky.curled) {
        bonus += 10;
      } else {
        penalty += 12;
        extraHint = 'Separa índice, medio y anular formando una W';
      }
    }

    const rawScore = diagInfo.matchedCount === 5 ? 92 + bonus - penalty : Math.min(82, diagInfo.score + Math.round(bonus / 2) - penalty);
    const finalScore = Math.max(10, Math.min(99, rawScore));
    const hint = finalScore >= 85
      ? `¡Excelente letra ${sid} LSC!`
      : (extraHint || diagInfo.primaryHint);
    const diag = `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`;

    return { score: finalScore, hint, diag, diagnostics: diagInfo };
  }
}

const fingerFeedbackEngine = new FingerFeedbackEngine().init();

if (typeof window !== 'undefined') {
  window.FingerFeedbackEngine = fingerFeedbackEngine;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FingerFeedbackEngine, fingerFeedbackEngine };
}
