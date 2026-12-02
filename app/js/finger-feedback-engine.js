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

  #result(score, hint, diag, diagnostics) {
    return { score, hint, diag, diagnostics };
  }

  #validateStaticLetterF(state, diagInfo) {
    if (!state.index.pointingUp) {
      return this.#result(45, 'Mantén el dedo índice recto y vertical hacia arriba', '⚠️ Falta índice vertical (F)', diagInfo);
    }
    if (state.middle.extended || state.ring.extended || state.pinky.extended) {
      return this.#result(52, 'Dobla los dedos medio, anular y meñique sobre la palma', '⚠️ Dobla los 3 dedos restantes (F)', diagInfo);
    }
    if (state.thumb.extended && !state.thumb.uprightClose) {
      return this.#result(62, 'Acerca el pulgar al índice (no lo abras en L)', '⚠️ Pulgar pegado al índice (F)', diagInfo);
    }
    if (!state.thumb.uprightClose) {
      return this.#result(68, 'Coloca el pulgar vertical junto al borde del índice', '⚠️ Alinea el pulgar en F', diagInfo);
    }
    return this.#result(96, '¡Excelente letra F LSC!', `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`, diagInfo);
  }

  #validateStaticLetterG(state, diagInfo) {
    if (state.index.extended || state.middle.extended || state.ring.extended || state.pinky.extended || state.index.spanRatio > 1.55) {
      return this.#result(48, 'Cierra completamente los 4 dedos formando un puño compacto', '⚠️ Cierra los dedos en puño (G)', diagInfo);
    }
    if (state.thumb.extended) {
      return this.#result(58, 'Recoge el pulgar sobre los dedos (no lo dejes afuera como A)', '⚠️ Pulgar recogido en puño (G)', diagInfo);
    }
    return this.#result(95, '¡Excelente letra G LSC!', `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`, diagInfo);
  }

  #validateStaticLetterH(state, diagInfo) {
    if (!state.index.pointingUp) {
      return this.#result(45, 'Extiende tu dedo índice vertical hacia arriba', '⚠️ Falta índice vertical (H)', diagInfo);
    }
    if (state.middle.extended || state.ring.extended || state.pinky.extended) {
      return this.#result(50, 'Dobla los dedos medio, anular y meñique en puño', '⚠️ Solo índice arriba y pulgar (H)', diagInfo);
    }
    if (!state.thumb.extended) {
      return this.#result(62, 'Extiende el pulgar hacia el frente/lado (no hagas D)', '⚠️ Falta pulgar extendido (H)', diagInfo);
    }
    return this.#result(96, '¡Excelente letra H LSC!', `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`, diagInfo);
  }

  #validateStaticLetterK(state, diagInfo) {
    if (!state.index.extended || !state.middle.extended) {
      return this.#result(45, 'Extiende índice y medio en tijera lateral', '⚠️ Extiende índice y medio (K)', diagInfo);
    }
    if (state.ring.extended || state.pinky.extended) {
      return this.#result(50, 'Dobla completamente los dedos anular y meñique', '⚠️ Cierra anular y meñique (K)', diagInfo);
    }
    if (state.indexMiddleSpread <= 0.30) {
      return this.#result(60, 'Separa el dedo índice y el dedo medio en tijera', '⚠️ Separa índice y medio (K)', diagInfo);
    }
    if (!state.thumb.inCleft) {
      return this.#result(68, 'Coloca el pulgar entre el índice y el medio', '⚠️ Apoya el pulgar en la horquilla (K)', diagInfo);
    }
    return this.#result(96, '¡Excelente letra K LSC!', `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`, diagInfo);
  }

  #validateStaticLetterM(state, diagInfo) {
    if (!state.index.pointingDown || !state.middle.pointingDown || !state.ring.pointingDown) {
      return this.#result(45, 'Flexiona la muñeca y apunta índice, medio y anular hacia abajo', '⚠️ 3 dedos hacia abajo (M)', diagInfo);
    }
    if (state.pinky.extended || state.thumb.extended) {
      return this.#result(52, 'Mantén recogidos el meñique y el pulgar en la M', '⚠️ Recoge meñique y pulgar (M)', diagInfo);
    }
    if (state.indexMiddleSpread <= 0.18 || state.middleRingSpread <= 0.18) {
      return this.#result(70, 'Separa los 3 dedos (índice, medio y anular) en tridente', '⚠️ Separa los 3 dedos (M)', diagInfo);
    }
    return this.#result(96, '¡Excelente letra M LSC!', `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`, diagInfo);
  }

  #validateStaticLetterN(state, diagInfo) {
    if (!state.index.pointingDown || !state.middle.pointingDown) {
      return this.#result(45, 'Apunta únicamente índice y medio hacia abajo con la muñeca flexionada', '⚠️ Índice y medio hacia abajo (N)', diagInfo);
    }
    if (state.ring.extended || state.pinky.extended || state.thumb.extended) {
      return this.#result(52, 'Recoge anular, meñique y pulgar (solo 2 dedos abajo en N)', '⚠️ Cierra anular, meñique y pulgar (N)', diagInfo);
    }
    if (state.indexMiddleSpread <= 0.20) {
      return this.#result(70, 'Separa ligeramente índice y medio formando V invertida', '⚠️ Abre índice y medio (N)', diagInfo);
    }
    return this.#result(96, '¡Excelente letra N LSC!', `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`, diagInfo);
  }

  #validateStaticLetterP(state, diagInfo) {
    if (!state.middle.pointingDown) {
      return this.#result(45, 'Apunta el dedo medio verticalmente hacia abajo bajo la mano', '⚠️ Dedo medio hacia abajo (P)', diagInfo);
    }
    if (state.index.extended || state.ring.extended || state.pinky.extended || state.thumb.extended) {
      return this.#result(50, 'Dobla el índice y recoge anular, meñique y pulgar (solo dedo medio abajo)', '⚠️ Solo dedo medio abajo (P)', diagInfo);
    }
    return this.#result(96, '¡Excelente letra P LSC!', `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`, diagInfo);
  }

  #validateStaticLetterQ(state, diagInfo) {
    if (state.middle.extended || state.ring.extended || state.pinky.extended) {
      return this.#result(48, 'Recoge los dedos medio, anular y meñique formando pico en Q', '⚠️ Cierra medio, anular y meñique (Q)', diagInfo);
    }
    if (!state.index.pinch) {
      return this.#result(54, 'Junta la yema del pulgar y el dedo índice en pinza', '⚠️ Falta pinza pulgar-índice (Q)', diagInfo);
    }
    return this.#result(96, '¡Excelente letra Q LSC!', `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`, diagInfo);
  }

  #validateStaticLetterR(state, diagInfo) {
    if (!state.index.pointingUp || !state.middle.pointingUp) {
      return this.#result(45, 'Levanta el índice y el dedo medio verticalmente hacia arriba', '⚠️ Índice y medio arriba (R)', diagInfo);
    }
    if (state.ring.extended || state.pinky.extended || state.thumb.extended) {
      return this.#result(50, 'Cierra el pulgar, anular y meñique en la palma', '⚠️ Recoge pulgar, anular y meñique (R)', diagInfo);
    }
    if (state.indexMiddleSpread >= 0.34) {
      return this.#result(64, 'Cruza o junta índice y medio (no los abras en V)', '⚠️ Junta o cruza índice y medio (R)', diagInfo);
    }
    return this.#result(96, '¡Excelente letra R LSC!', `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`, diagInfo);
  }

  #validateStaticLetterS(state, diagInfo) {
    if (state.index.extended || state.middle.extended || state.ring.extended || state.pinky.extended || state.index.spanRatio > 1.55) {
      return this.#result(48, 'Cierra todos los dedos en un puño firme', '⚠️ Cierra los dedos en puño (S)', diagInfo);
    }
    if (state.thumb.extended || state.thumbToMiddlePipRatio >= 0.85) {
      return this.#result(58, 'Cruza el pulgar horizontalmente por delante de los dedos (no lo dejes afuera como A)', '⚠️ Pulgar cruzado al frente (S)', diagInfo);
    }
    return this.#result(95, '¡Excelente letra S LSC!', `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`, diagInfo);
  }

  #validateStaticLetterT(state, diagInfo) {
    if (state.index.extended || state.middle.extended || state.ring.extended || state.pinky.extended) {
      return this.#result(48, 'Cierra índice, medio, anular y meñique en puño', '⚠️ Cierra los 4 dedos en puño (T)', diagInfo);
    }
    if (state.thumb.extended || !state.thumb.inCleft) {
      return this.#result(56, 'Inserta el pulgar entre el dedo índice y el medio', '⚠️ Pulgar entre índice y medio (T)', diagInfo);
    }
    const score = state.thumb.betweenIndexMid ? 96 : 94;
    return this.#result(score, '¡Excelente letra T LSC!', `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`, diagInfo);
  }

  #validateStaticLetterW(state, diagInfo) {
    if (!state.index.pointingUp || !state.middle.pointingUp || !state.ring.pointingUp) {
      return this.#result(45, 'Levanta índice, medio y anular rectos hacia arriba formando una W', '⚠️ 3 dedos arriba (W)', diagInfo);
    }
    if (state.pinky.extended || state.thumb.extended) {
      return this.#result(52, 'Recoge el meñique y sujétalo con el pulgar en la palma', '⚠️ Recoge meñique y pulgar (W)', diagInfo);
    }
    if (state.indexMiddleSpread <= 0.20 || state.middleRingSpread <= 0.20) {
      return this.#result(70, 'Separa los 3 dedos en abanico formando la W', '⚠️ Separa índice, medio y anular (W)', diagInfo);
    }
    return this.#result(96, '¡Excelente letra W LSC!', `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`, diagInfo);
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

    const validators = {
      F: () => this.#validateStaticLetterF(state, diagInfo),
      G: () => this.#validateStaticLetterG(state, diagInfo),
      H: () => this.#validateStaticLetterH(state, diagInfo),
      K: () => this.#validateStaticLetterK(state, diagInfo),
      M: () => this.#validateStaticLetterM(state, diagInfo),
      N: () => this.#validateStaticLetterN(state, diagInfo),
      P: () => this.#validateStaticLetterP(state, diagInfo),
      Q: () => this.#validateStaticLetterQ(state, diagInfo),
      R: () => this.#validateStaticLetterR(state, diagInfo),
      S: () => this.#validateStaticLetterS(state, diagInfo),
      T: () => this.#validateStaticLetterT(state, diagInfo),
      W: () => this.#validateStaticLetterW(state, diagInfo),
      J: () => this.#validateDynamicLetterJ(lm, state, diagInfo, bodyAnchors),
      Z: () => this.#validateDynamicLetterZ(lm, state, diagInfo, bodyAnchors)
    };
    if (validators[sid]) {
      return validators[sid]();
    }

    const rawScore = diagInfo.matchedCount === 5 ? 92 : Math.min(82, diagInfo.score);
    const finalScore = Math.max(10, Math.min(99, rawScore));
    const hint = finalScore >= 85
      ? `¡Excelente letra ${sid} LSC!`
      : diagInfo.primaryHint;
    const diag = `${diagInfo.matchedCount}/5 dedos · ${diagInfo.primaryHint}`;

    return this.#result(finalScore, hint, diag, diagInfo);
  }
}

const fingerFeedbackEngine = new FingerFeedbackEngine().init();

if (typeof window !== 'undefined') {
  window.FingerFeedbackEngine = fingerFeedbackEngine;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { FingerFeedbackEngine, fingerFeedbackEngine };
}
