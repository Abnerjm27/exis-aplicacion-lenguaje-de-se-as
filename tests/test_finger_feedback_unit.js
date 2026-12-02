const assert = require('assert');
const fs = require('fs');
const path = require('path');

const { FingerFeedbackEngine } = require('../app/js/finger-feedback-engine.js');
const { SRSClient } = require('../app/js/srs-client.js');

// Cargar SIGNS_DATA, BodyAnchorDetector y TrajectoryTracker en global.window
global.window = global.window || global;
global.localStorage = (() => {
  const store = {};
  return {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
})();
eval(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'signs-data.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'body-anchor-detector.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'trajectory-tracker.js'), 'utf8'));

function makeBaseHand() {
  // 21 landmarks con muñeca en (0.5, 0.7) y MCP medio en (0.5, 0.5) => palmScale = 0.2
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.6 }));
  lm[0] = { x: 0.50, y: 0.70 }; // wrist
  lm[1] = { x: 0.44, y: 0.66 };
  lm[2] = { x: 0.41, y: 0.60 };
  lm[3] = { x: 0.42, y: 0.56 };
  lm[4] = { x: 0.46, y: 0.55 }; // thumb tucked default
  // index (5-8) curled default
  lm[5] = { x: 0.44, y: 0.50 }; lm[6] = { x: 0.44, y: 0.44 }; lm[7] = { x: 0.44, y: 0.49 }; lm[8] = { x: 0.44, y: 0.54 };
  // middle (9-12) curled default
  lm[9] = { x: 0.50, y: 0.50 }; lm[10] = { x: 0.50, y: 0.43 }; lm[11] = { x: 0.50, y: 0.49 }; lm[12] = { x: 0.50, y: 0.55 };
  // ring (13-16) curled default
  lm[13] = { x: 0.55, y: 0.51 }; lm[14] = { x: 0.55, y: 0.45 }; lm[15] = { x: 0.55, y: 0.50 }; lm[16] = { x: 0.55, y: 0.56 };
  // pinky (17-20) curled default
  lm[17] = { x: 0.60, y: 0.53 }; lm[18] = { x: 0.60, y: 0.47 }; lm[19] = { x: 0.60, y: 0.52 }; lm[20] = { x: 0.60, y: 0.57 };
  return lm;
}

function extendUp(lm, mcp, pip, tip, xOffset = 0) {
  const base = lm[mcp];
  lm[pip] = { x: base.x + xOffset * 0.4, y: base.y - 0.12 };
  lm[tip] = { x: base.x + xOffset, y: base.y - 0.24 };
}

function extendDown(lm, mcp, pip, tip, xOffset = 0) {
  const base = lm[mcp];
  // Para dedos hacia abajo, wrist arriba (y=0.30) y MCP en y=0.50
  lm[pip] = { x: base.x + xOffset * 0.4, y: base.y + 0.12 };
  lm[tip] = { x: base.x + xOffset, y: base.y + 0.24 };
}

function translateHand(lm, dx, dy) {
  return lm.map(p => ({ x: p.x + dx, y: p.y + dy }));
}

function makeHandFacingDown() {
  const lm = makeBaseHand();
  lm[0] = { x: 0.50, y: 0.30 }; // wrist arriba
  lm[2] = { x: 0.44, y: 0.40 };
  lm[4] = { x: 0.48, y: 0.45 }; // thumb tucked
  lm[5] = { x: 0.42, y: 0.50 }; lm[6] = { x: 0.42, y: 0.55 }; lm[8] = { x: 0.44, y: 0.46 };
  lm[9] = { x: 0.50, y: 0.50 }; lm[10] = { x: 0.50, y: 0.55 }; lm[12] = { x: 0.50, y: 0.46 };
  lm[13] = { x: 0.56, y: 0.50 }; lm[14] = { x: 0.56, y: 0.55 }; lm[16] = { x: 0.56, y: 0.46 };
  lm[17] = { x: 0.62, y: 0.50 }; lm[18] = { x: 0.62, y: 0.55 }; lm[20] = { x: 0.62, y: 0.46 };
  return lm;
}

console.log('🧪 [TEST] Iniciando pruebas unitarias de FingerFeedbackEngine y SRSClient...');
const engine = new FingerFeedbackEngine().init();

// 1. Ciclo de vida POO estándar
['init', 'start', 'update', 'reset', 'destroy'].forEach(m => {
  assert.strictEqual(typeof engine[m], 'function', `Falta método ${m}`);
});

// 2. Letra F: índice arriba + pulgar vertical cercano al índice, rechaza puño, L y V
const lmF = makeBaseHand();
extendUp(lmF, 5, 6, 8);
lmF[4] = { x: 0.40, y: 0.43 }; // pulgar casi vertical al lado del índice
const resF = engine.evaluateLetter('F', lmF);
assert.ok(resF.score >= 85, `F positiva esperada >= 85, obtuvo ${resF.score} (${resF.hint})`);
assert.ok(engine.evaluateLetter('F', makeBaseHand()).score < 85, 'F cerrada negativa esperada < 85');
const lmFLWide = makeBaseHand();
extendUp(lmFLWide, 5, 6, 8);
lmFLWide[4] = { x: 0.25, y: 0.56 }; // pulgar abierto en L
assert.ok(engine.evaluateLetter('F', lmFLWide).score < 85, 'F debe rechazar pulgar abierto en L');
const lmFV = makeBaseHand();
extendUp(lmFV, 5, 6, 8, -0.04);
extendUp(lmFV, 9, 10, 12, 0.04);
lmFV[4] = { x: 0.40, y: 0.43 };
assert.ok(engine.evaluateLetter('F', lmFV).score < 85, 'F debe rechazar dedo medio extendido (V)');
console.log('  ✅ [PASS] 1. Letra F aprobada y rechaza puño cerrado, L y V.');

// 3. Letra G: puño compacto, rechaza índice apuntando o pulgar abierto (A)
const lmG = makeBaseHand();
const resG = engine.evaluateLetter('G', lmG);
assert.ok(resG.score >= 85, `G positiva esperada >= 85, obtuvo ${resG.score}`);
const lmGBad = makeBaseHand();
extendUp(lmGBad, 5, 6, 8);
const resGBad = engine.evaluateLetter('G', lmGBad);
assert.ok(resGBad.score < 85, `G con índice extendido esperada < 85, obtuvo ${resGBad.score}`);
const lmGThumbOut = makeBaseHand();
lmGThumbOut[4] = { x: 0.25, y: 0.48 };
assert.ok(engine.evaluateLetter('G', lmGThumbOut).score < 85, 'G debe rechazar pulgar extendido (A)');
const lmGArchC = makeBaseHand();
lmGArchC[6] = { x: 0.34, y: 0.38 };
lmGArchC[8] = { x: 0.37, y: 0.38 }; // arco abierto tipo C (spanRatio > 1.55 sin ser recto)
assert.ok(engine.evaluateLetter('G', lmGArchC).score < 85, 'G debe rechazar arco abierto (C)');
console.log('  ✅ [PASS] 2. Letra G aprobada y rechaza índice, pulgar afuera (A) y arco (C).');

// 4. Letra H: índice arriba + pulgar extendido al frente/lado, rechaza puño, V y D (pulgar recogido)
const lmH = makeBaseHand();
extendUp(lmH, 5, 6, 8);
lmH[4] = { x: 0.30, y: 0.55 }; // pulgar extendido
const resH = engine.evaluateLetter('H', lmH);
assert.ok(resH.score >= 85, `H positiva esperada >= 85, obtuvo ${resH.score}`);
assert.ok(engine.evaluateLetter('H', makeBaseHand()).score < 85, 'H debe rechazar puño cerrado');
const lmHBadV = makeBaseHand();
extendUp(lmHBadV, 5, 6, 8, -0.05);
extendUp(lmHBadV, 9, 10, 12, 0.05);
lmHBadV[4] = { x: 0.30, y: 0.55 };
assert.ok(engine.evaluateLetter('H', lmHBadV).score < 85, 'H debe rechazar dedo medio extendido (V)');
const lmHBadD = makeBaseHand();
extendUp(lmHBadD, 5, 6, 8);
assert.ok(engine.evaluateLetter('H', lmHBadD).score < 85, 'H debe rechazar pulgar recogido (D)');
console.log('  ✅ [PASS] 3. Letra H aprobada y rechaza puño, V y D.');

// 5. Letra J: validación secuencial de posición de mano (<60 en poses erróneas) + movimiento (3 waypoints)
const lmJ = makeBaseHand();
lmJ[18] = { x: 0.68, y: 0.51 };
lmJ[20] = { x: 0.78, y: 0.48 };
const chestAnchorOk = { chest: { x: 0.5, y: 0.65, detected: true } };
const chestAnchorTooHigh = { chest: { x: 0.5, y: 0.20, detected: true } };
const resJ = engine.evaluateLetter('J', lmJ, chestAnchorOk);
assert.ok(resJ.score >= 85, `J positiva en zona de pecho esperada >= 85, obtuvo ${resJ.score}`);
assert.ok(engine.evaluateLetter('J', makeBaseHand(), chestAnchorOk).score < 60, 'J debe bloquear puño cerrado (<60)');
const lmJBadU = makeBaseHand();
extendUp(lmJBadU, 5, 6, 8);
lmJBadU[18] = { x: 0.68, y: 0.51 };
lmJBadU[20] = { x: 0.78, y: 0.48 };
assert.ok(engine.evaluateLetter('J', lmJBadU, chestAnchorOk).score < 60, 'J debe bloquear U (<60)');
const lmJBadY = makeBaseHand();
lmJBadY[4] = { x: 0.25, y: 0.55 };
lmJBadY[18] = { x: 0.68, y: 0.51 };
lmJBadY[20] = { x: 0.78, y: 0.48 };
assert.ok(engine.evaluateLetter('J', lmJBadY, chestAnchorOk).score < 60, 'J debe bloquear pulgar extendido Y (<60)');
assert.ok(engine.evaluateLetter('J', lmJ, chestAnchorTooHigh).score < 60, 'J fuera de altura corporal debe bloquear (<60)');

const signJObj = window.SIGNS_DATA.letters.find(l => l.id === 'J');
window.TrajectoryTracker.start(signJObj);
window.TrajectoryTracker.setBodyAnchorOverride(chestAnchorOk);
const jPts = window.TrajectoryTracker.getDynamicPoints();
assert.strictEqual(jPts.length, 3, 'J debe generar 3 puntos dinámicos');
jPts.forEach(pt => {
  const frameLm = translateHand(lmJ, pt.x - lmJ[20].x, pt.y - lmJ[20].y);
  assert.ok(engine.evaluateLetter('J', frameLm, chestAnchorOk).score >= 85, 'Postura J debe aprobar en cada punto');
  window.TrajectoryTracker.update([frameLm], 640, 480);
});
assert.strictEqual(window.TrajectoryTracker.isCompleted(), true, 'J debe completar los 3 waypoints de trayectoria');
console.log('  ✅ [PASS] 4. Letra J verificada (posición estática estricta <60 en fallos + 3 waypoints).');

// 6. Letra K: índice y medio en tijera con pulgar en horquilla, rechaza puño, R y W
const lmK = makeBaseHand();
extendUp(lmK, 5, 6, 8, -0.06);
extendUp(lmK, 9, 10, 12, 0.08);
lmK[4] = { x: 0.47, y: 0.45 };
const resK = engine.evaluateLetter('K', lmK);
assert.ok(resK.score >= 85, `K positiva esperada >= 85, obtuvo ${resK.score} (${resK.hint})`);
assert.ok(engine.evaluateLetter('K', makeBaseHand()).score < 85, 'K debe rechazar puño cerrado');
const lmKBadNarrow = makeBaseHand();
extendUp(lmKBadNarrow, 5, 6, 8, 0.02);
extendUp(lmKBadNarrow, 9, 10, 12, -0.02);
lmKBadNarrow[4] = { x: 0.47, y: 0.45 };
assert.ok(engine.evaluateLetter('K', lmKBadNarrow).score < 85, 'K debe rechazar dedos cruzados estrechos (R)');
const lmKBadW = makeBaseHand();
extendUp(lmKBadW, 5, 6, 8, -0.06);
extendUp(lmKBadW, 9, 10, 12, 0.0);
extendUp(lmKBadW, 13, 14, 16, 0.06);
lmKBadW[4] = { x: 0.47, y: 0.45 };
assert.ok(engine.evaluateLetter('K', lmKBadW).score < 85, 'K debe rechazar anular extendido (W)');
console.log('  ✅ [PASS] 5. Letra K aprobada y rechaza puño, R y W.');

// 7. Letra M: 3 dedos hacia abajo en tridente, rechaza N (solo 2 abajo), P (1 abajo) y W (3 arriba)
const lmM = makeHandFacingDown();
extendDown(lmM, 5, 6, 8, -0.07);
extendDown(lmM, 9, 10, 12, 0.0);
extendDown(lmM, 13, 14, 16, 0.07);
const resM = engine.evaluateLetter('M', lmM);
assert.ok(resM.score >= 85, `M positiva esperada >= 85, obtuvo ${resM.score} (${resM.hint})`);
const lmMN = makeHandFacingDown();
extendDown(lmMN, 5, 6, 8, -0.05);
extendDown(lmMN, 9, 10, 12, 0.06);
assert.ok(engine.evaluateLetter('M', lmMN).score < 85, 'M debe rechazar 2 dedos abajo (N)');
const lmMP = makeHandFacingDown();
extendDown(lmMP, 9, 10, 12, 0.0);
assert.ok(engine.evaluateLetter('M', lmMP).score < 85, 'M debe rechazar 1 dedo abajo (P)');
const lmMW = makeBaseHand();
extendUp(lmMW, 5, 6, 8, -0.06);
extendUp(lmMW, 9, 10, 12, 0.0);
extendUp(lmMW, 13, 14, 16, 0.06);
assert.ok(engine.evaluateLetter('M', lmMW).score < 85, 'M debe rechazar 3 dedos arriba (W)');
console.log('  ✅ [PASS] 6. Letra M aprobada y rechaza N, P y W.');

// 8. Letra N: 2 dedos hacia abajo en V invertida, rechaza M (3 abajo), P (1 abajo) y V (2 arriba)
const lmN = makeHandFacingDown();
extendDown(lmN, 5, 6, 8, -0.05);
extendDown(lmN, 9, 10, 12, 0.06);
const resN = engine.evaluateLetter('N', lmN);
assert.ok(resN.score >= 85, `N positiva esperada >= 85, obtuvo ${resN.score} (${resN.hint})`);
assert.ok(engine.evaluateLetter('N', lmM).score < 85, 'N debe rechazar 3 dedos abajo (M)');
assert.ok(engine.evaluateLetter('N', lmMP).score < 85, 'N debe rechazar 1 dedo abajo (P)');
const lmNV = makeBaseHand();
extendUp(lmNV, 5, 6, 8, -0.05);
extendUp(lmNV, 9, 10, 12, 0.06);
assert.ok(engine.evaluateLetter('N', lmNV).score < 85, 'N debe rechazar dedos apuntando arriba (V)');
console.log('  ✅ [PASS] 7. Letra N aprobada y rechaza M, P y V.');

// 9. Letra P: solo dedo medio colgando hacia abajo, rechaza N, M y puño cerrado
const lmP = makeHandFacingDown();
extendDown(lmP, 9, 10, 12, 0.0);
const resP = engine.evaluateLetter('P', lmP);
assert.ok(resP.score >= 85, `P positiva esperada >= 85, obtuvo ${resP.score} (${resP.hint})`);
assert.ok(engine.evaluateLetter('P', lmN).score < 85, 'P debe rechazar índice extendido hacia abajo (N)');
assert.ok(engine.evaluateLetter('P', lmM).score < 85, 'P debe rechazar 3 dedos abajo (M)');
assert.ok(engine.evaluateLetter('P', makeBaseHand()).score < 85, 'P debe rechazar puño cerrado');
console.log('  ✅ [PASS] 8. Letra P aprobada y rechaza N, M y puño.');

// 10. Lote 2 (Q, R, S, T, W, Z) — positivos y negativos de confusión
const lmQ = makeBaseHand();
lmQ[4] = { x: 0.44, y: 0.56 }; lmQ[8] = { x: 0.45, y: 0.55 }; // pinza LSC70 (arriba o abajo)
assert.ok(engine.evaluateLetter('Q', lmQ).score >= 85, 'Q positiva esperada >= 85');
const lmQBadOpen = makeBaseHand();
extendUp(lmQBadOpen, 5, 6, 8);
extendUp(lmQBadOpen, 9, 10, 12);
assert.ok(engine.evaluateLetter('Q', lmQBadOpen).score < 85, 'Q debe rechazar mano abierta');
const lmQBadD = makeBaseHand();
extendUp(lmQBadD, 5, 6, 8);
assert.ok(engine.evaluateLetter('Q', lmQBadD).score < 85, 'Q debe rechazar índice recto sin pinza (D)');

const lmR = makeBaseHand();
extendUp(lmR, 5, 6, 8, 0.02);
extendUp(lmR, 9, 10, 12, -0.02);
assert.ok(engine.evaluateLetter('R', lmR).score >= 85, 'R positiva esperada >= 85');
assert.ok(engine.evaluateLetter('R', lmNV).score < 85, 'R debe rechazar V abierta');
assert.ok(engine.evaluateLetter('R', lmMW).score < 85, 'R debe rechazar 3 dedos arriba (W)');
assert.ok(engine.evaluateLetter('R', lmN).score < 85, 'R debe rechazar dedos hacia abajo (N)');

const lmS = makeBaseHand();
assert.ok(engine.evaluateLetter('S', lmS).score >= 85, 'S positiva esperada >= 85');
assert.ok(engine.evaluateLetter('S', lmMW).score < 85, 'S debe rechazar mano abierta');
assert.ok(engine.evaluateLetter('S', lmGThumbOut).score < 85, 'S debe rechazar pulgar extendido afuera (A)');

const lmT = makeBaseHand();
assert.ok(engine.evaluateLetter('T', lmT).score >= 85, 'T positiva esperada >= 85');
const lmTBad = makeBaseHand();
lmTBad[4] = { x: 0.25, y: 0.56 }; // pulgar abierto hacia afuera, no entre índice y medio
const resTBad = engine.evaluateLetter('T', lmTBad);
assert.ok(resTBad.score < 85, `T con pulgar afuera esperada < 85, obtuvo ${resTBad.score}`);
assert.ok(resTBad.hint.toLowerCase().includes('pulgar'), `Hint de T esperada mención de pulgar: ${resTBad.hint}`);
assert.ok(engine.evaluateLetter('T', lmMW).score < 85, 'T debe rechazar mano abierta');

const lmW = makeBaseHand();
extendUp(lmW, 5, 6, 8, -0.06);
extendUp(lmW, 9, 10, 12, 0.0);
extendUp(lmW, 13, 14, 16, 0.06);
assert.ok(engine.evaluateLetter('W', lmW).score >= 85, 'W positiva esperada >= 85');
const lmWB = makeBaseHand();
extendUp(lmWB, 5, 6, 8);
extendUp(lmWB, 9, 10, 12);
extendUp(lmWB, 13, 14, 16);
extendUp(lmWB, 17, 18, 20);
assert.ok(engine.evaluateLetter('W', lmWB).score < 85, 'W debe rechazar 4 dedos arriba (B)');
assert.ok(engine.evaluateLetter('W', lmNV).score < 85, 'W debe rechazar 2 dedos arriba (V)');
assert.ok(engine.evaluateLetter('W', lmM).score < 85, 'W debe rechazar 3 dedos abajo (M)');

const lmZSingle = makeBaseHand();
extendUp(lmZSingle, 5, 6, 8);
assert.ok(engine.evaluateLetter('Z', lmZSingle, chestAnchorOk).score >= 85, 'Z con índice único en pecho esperada >= 85');
const lmZTwoJoined = makeBaseHand();
extendUp(lmZTwoJoined, 5, 6, 8, 0.01);
extendUp(lmZTwoJoined, 9, 10, 12, -0.02); // índice + medio juntos (LSC70 Z.jpg)
assert.ok(engine.evaluateLetter('Z', lmZTwoJoined, chestAnchorOk).score >= 85, 'Z con índice y medio juntos LSC70 esperada >= 85');
assert.ok(engine.evaluateLetter('Z', lmNV, chestAnchorOk).score < 60, 'Z debe bloquear V abierta (<60)');
assert.ok(engine.evaluateLetter('Z', makeBaseHand(), chestAnchorOk).score < 60, 'Z debe bloquear puño cerrado (<60)');
const lmZBadL = makeBaseHand();
extendUp(lmZBadL, 5, 6, 8);
lmZBadL[4] = { x: 0.25, y: 0.56 };
assert.ok(engine.evaluateLetter('Z', lmZBadL, chestAnchorOk).score < 60, 'Z debe bloquear pulgar abierto en L (<60)');
assert.ok(engine.evaluateLetter('Z', lmWB, chestAnchorOk).score < 60, 'Z debe bloquear palma abierta (<60)');
assert.ok(engine.evaluateLetter('Z', lmZTwoJoined, chestAnchorTooHigh).score < 60, 'Z fuera de altura corporal debe bloquear (<60)');

const signZObj = window.SIGNS_DATA.letters.find(l => l.id === 'Z');
window.TrajectoryTracker.start(signZObj);
window.TrajectoryTracker.setBodyAnchorOverride(chestAnchorOk);
const zPts = window.TrajectoryTracker.getDynamicPoints();
assert.strictEqual(zPts.length, 4, 'Z debe generar 4 puntos dinámicos en zigzag');
const lmZTrace = makeBaseHand();
// Mano LSC70 real de Z (índice y medio extendidos juntos en diagonal al frente)
lmZTrace[5] = { x: 0.44, y: 0.52 }; lmZTrace[6] = { x: 0.37, y: 0.50 }; lmZTrace[8] = { x: 0.28, y: 0.48 };
lmZTrace[9] = { x: 0.50, y: 0.53 }; lmZTrace[10] = { x: 0.42, y: 0.51 }; lmZTrace[12] = { x: 0.33, y: 0.49 };
zPts.forEach(pt => {
  const frameLm = translateHand(lmZTrace, pt.x - lmZTrace[8].x, pt.y - lmZTrace[8].y);
  const resStep = engine.evaluateLetter('Z', frameLm, chestAnchorOk);
  assert.ok(resStep.score >= 85, `Postura Z debe aprobar en cada vértice (obtuvo ${resStep.score}: ${resStep.hint})`);
  window.TrajectoryTracker.update([frameLm], 640, 480);
});
assert.strictEqual(window.TrajectoryTracker.isCompleted(), true, 'Z debe completar los 4 vértices en zigzag');
console.log('  ✅ [PASS] 9. Lote 2 (Q, R, S, T, W) + Z secuencial (posición <60 en fallos + 4 waypoints) verificados.');

// 11. Trayectorias dinámicas MediaPipe en SIGNS_DATA para letras J y Z
const letterJ = window.SIGNS_DATA.letters.find(l => l.id === 'J');
const letterZ = window.SIGNS_DATA.letters.find(l => l.id === 'Z');
assert.ok(letterJ && letterJ.trajectory && letterJ.trajectory.enabled === true, 'Letra J debe tener trajectory.enabled === true');
assert.strictEqual(letterJ.trajectory.trackingLandmark, 20, 'Letra J debe rastrear landmark 20 (meñique)');
assert.strictEqual(letterJ.trajectory.points.length, 3, 'Letra J debe definir 3 puntos');
assert.ok(letterJ.trajectory.bodyZone && letterJ.trajectory.points.every(p => p.anchor && typeof p.dx === 'number' && typeof p.dy === 'number'));

assert.ok(letterZ && letterZ.trajectory && letterZ.trajectory.enabled === true, 'Letra Z debe tener trajectory.enabled === true');
assert.strictEqual(letterZ.trajectory.trackingLandmark, 8, 'Letra Z debe rastrear landmark 8 (índice)');
assert.strictEqual(letterZ.trajectory.points.length, 4, 'Letra Z debe definir 4 puntos');
assert.ok(letterZ.trajectory.bodyZone && letterZ.trajectory.points.every(p => p.anchor && typeof p.dx === 'number' && typeof p.dy === 'number'));
console.log('  ✅ [PASS] 10. Trayectorias MediaPipe de letras dinámicas J y Z verificadas.');

// 11. Diagnósticos granulares en las 24 letras
const letters24 = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L',
  'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'Z'
];
letters24.forEach(l => {
  const d = engine.getFingerDiagnostics(l, makeBaseHand());
  assert.ok(d && d.fingers && Object.keys(d.fingers).length === 5, `Diagnóstico incompleto para ${l}`);
  assert.ok(typeof d.primaryHint === 'string' && d.primaryHint.length > 0);
});
console.log('  ✅ [PASS] 10. getFingerDiagnostics cubre las 24 letras (5 dedos por letra).');

// 11. SRSClient Leitner y getDueSigns
const srs = new SRSClient().init();
const t0 = Date.UTC(2026, 10, 24, 12, 0, 0);
const statFail = srs.recordAttempt('M', false, t0);
assert.strictEqual(statFail.box, 1);
assert.strictEqual(statFail.attempts, 1);
assert.strictEqual(statFail.successes, 0);

const statPass = srs.recordAttempt('M', true, t0 + 1000);
assert.strictEqual(statPass.box, 2);
assert.strictEqual(statPass.attempts, 2);
assert.strictEqual(statPass.successes, 1);

const dueFuture = srs.getDueSigns(3, t0 + 30 * 3600 * 1000);
assert.strictEqual(dueFuture.length, 3);
assert.strictEqual(dueFuture[0].signId, 'M', 'M vencida debe aparecer primero');
console.log('  ✅ [PASS] 10. SRSClient Leitner y priorización verificados.');

console.log('\n🎉 ¡TODAS LAS PRUEBAS DE FingerFeedbackEngine Y SRSClient PASARON! (10/10)');
