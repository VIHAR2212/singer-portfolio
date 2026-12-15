import test from "node:test";
import assert from "node:assert/strict";
import {
  RAGA_YAMAN_SCALE,
  LOTUS_TIER_COUNTS,
  LOTUS_TOTAL_PETALS,
  LOTUS_STAMEN_COUNT,
  getRagaYamanNoteForStep,
  getRagaNoteForStringIndex,
  computeLotusCenterY,
  computeStageChoreography,
  computePetalIdleMotion,
  createInitialLotusWindState,
  projectDownwardWindToLocal,
  localPetalToScreen,
  stepLotusWindBend,
  createGlitterParticle,
  stepGlitterParticles,
  computeSitarStringGeometries,
  getStringYAtX,
  detectCrossedStrings,
  createInitialStringWaves,
  pluckStringWave,
  stepStringWaves,
} from "./stage-choreography";

test("Raga Yaman scale has 8 authentic Swaras with ascending & descending cycle", () => {
  assert.equal(RAGA_YAMAN_SCALE.length, 8);
  assert.equal(RAGA_YAMAN_SCALE[0].swara, "Sa");
  assert.equal(RAGA_YAMAN_SCALE[3].swara, "Ma#");
  assert.equal(RAGA_YAMAN_SCALE[7].swara, "Taar Sa");

  assert.equal(getRagaYamanNoteForStep(0).swara, "Sa");
  assert.equal(getRagaYamanNoteForStep(7).swara, "Taar Sa");
  assert.equal(getRagaYamanNoteForStep(8).swara, "Ni");
  assert.equal(getRagaYamanNoteForStep(14).swara, "Sa");
  assert.equal(getRagaYamanNoteForStep(-1).swara, "Re");

  assert.equal(getRagaNoteForStringIndex(6).swara, "Sa");
  assert.equal(getRagaNoteForStringIndex(0).swara, "Ni");
});

test("Lotus has 5 lush overlapping tiers totaling 50 organic petals and 60 two-ring stamens with zero rotation", () => {
  const state = createInitialLotusWindState(202605);
  assert.equal(state.rotation, 0);
  assert.deepEqual([...LOTUS_TIER_COUNTS], [14, 12, 10, 8, 6]);
  assert.equal(state.petals.length, LOTUS_TOTAL_PETALS);
  assert.equal(state.petals.length, 50);
  assert.equal(state.stamens.length, LOTUS_STAMEN_COUNT);
  assert.equal(state.stamens.length, 60);

  for (let tier = 0; tier < 5; tier++) {
    const count = state.petals.filter((p) => p.tier === tier).length;
    assert.equal(count, LOTUS_TIER_COUNTS[tier]);
  }

  const outerStamens = state.stamens.filter((s) => s.ring === 0).length;
  const innerStamens = state.stamens.filter((s) => s.ring === 1).length;
  assert.equal(outerStamens, 30);
  assert.equal(innerStamens, 30);

  const distinctOuterRatios = new Set(
    state.petals.filter((p) => p.tier === 0).map((p) => p.outerRatio.toFixed(4))
  );
  assert.ok(distinctOuterRatios.size > 6);
});

test("Continuous living idle motion produces radial breathing bloom wave and breeze ripple", () => {
  const a0 = computePetalIdleMotion(0.5, 0, Math.PI / 4, 1.0);
  const a1 = computePetalIdleMotion(2.1, 0, Math.PI / 4, 1.0);
  const inner = computePetalIdleMotion(0.5, 4, Math.PI / 4, 0.24);

  // Breathing wave ripples outward across tiers with phase lag
  assert.notEqual(a0.bloomWave.toFixed(4), inner.bloomWave.toFixed(4));
  // Motion changes smoothly over time while idle
  assert.notEqual(a0.idleBendX.toFixed(4), a1.idleBendX.toFixed(4));
  assert.ok(Math.abs(a0.bloomLengthScale - 1) > 0.001);
});

test("Downward aerodynamic wind bends BOTH left and right petals downward (+Y screen), outer deeper than inner, then rebounds", () => {
  const rightProj = projectDownwardWindToLocal(Math.PI / 2, 100);
  const leftProj = projectDownwardWindToLocal(-Math.PI / 2, 100);
  const rightScreenDelta = localPetalToScreen(0, 0, Math.PI / 2, rightProj.fx, rightProj.fy);
  const leftScreenDelta = localPetalToScreen(0, 0, -Math.PI / 2, leftProj.fx, leftProj.fy);

  assert.ok(rightScreenDelta.y > 95);
  assert.ok(leftScreenDelta.y > 95);
  assert.ok(Math.abs(rightScreenDelta.x) < 1e-6);
  assert.ok(Math.abs(leftScreenDelta.x) < 1e-6);

  let state = createInitialLotusWindState(202605);
  const initialAngles = state.petals.map((p) => p.theta);

  for (let i = 0; i < 16; i++) {
    state = stepLotusWindBend(state, 1500, 1 / 60);
  }

  assert.equal(state.rotation, 0);
  state.petals.forEach((p, idx) => {
    assert.equal(p.theta, initialAngles[idx]);
  });

  const outerPetals = state.petals.filter((p) => p.tier === 0);
  const rightPetal = outerPetals.reduce((best, p) =>
    Math.sin(p.theta) > Math.sin(best.theta) ? p : best
  );
  const leftPetal = outerPetals.reduce((best, p) =>
    Math.sin(p.theta) < Math.sin(best.theta) ? p : best
  );

  const rightTipShift = localPetalToScreen(0, 0, rightPetal.theta, rightPetal.bendX, rightPetal.bendY);
  const leftTipShift = localPetalToScreen(0, 0, leftPetal.theta, leftPetal.bendX, leftPetal.bendY);

  assert.ok(rightTipShift.y > 8);
  assert.ok(leftTipShift.y > 8);

  const avgOuterBend =
    state.petals
      .filter((p) => p.tier === 0)
      .reduce((sum, p) => sum + Math.hypot(p.bendX, p.bendY), 0) / LOTUS_TIER_COUNTS[0];
  const avgInnerBend =
    state.petals
      .filter((p) => p.tier === 4)
      .reduce((sum, p) => sum + Math.hypot(p.bendX, p.bendY), 0) / LOTUS_TIER_COUNTS[4];

  assert.ok(avgOuterBend > avgInnerBend * 1.8);

  for (let i = 0; i < 180; i++) {
    state = stepLotusWindBend(state, 0, 1 / 60);
  }
  const maxResidualBend = Math.max(...state.petals.map((p) => Math.hypot(p.bendX, p.bendY)));
  assert.ok(maxResidualBend < 0.25);
});

test("Lotus rises upward with scroll (height * 0.49 - smoothScrollY * 0.88) instead of fading in place, while sitar strings emerge at Section [01]", () => {
  assert.equal(computeLotusCenterY(900, 0), 900 * 0.49);
  assert.equal(computeLotusCenterY(900, 500), 900 * 0.49 - 500 * 0.88);

  const top = computeStageChoreography(0, 960, 900, 342);
  assert.equal(top.stage, "lotus");
  assert.equal(top.lotusOpacity, 1);
  assert.equal(top.lotusVisible, true);
  assert.equal(top.sitarReveal, 0);

  // Mid-scroll: lotus has moved upward while staying solid (not fading in place!)
  const mid = computeStageChoreography(400, 960, 900, 342);
  assert.ok(mid.lotusCenterY < top.lotusCenterY - 300);
  assert.equal(mid.lotusOpacity, 1);
  assert.equal(mid.lotusVisible, true);

  // Deep scroll: lotus has risen cleanly above top edge and sitar strings are fully locked in
  const deep = computeStageChoreography(1350, 960, 900, 342);
  assert.equal(deep.stage, "sitar");
  assert.equal(deep.lotusVisible, false);
  assert.equal(deep.lotusOpacity, 0);
  assert.equal(deep.sitarReveal, 1);
});

test("Golden glitter particles emit with trails (both ambient & scroll flex), drift gently downward, and expire cleanly", () => {
  const scrollP = createGlitterParticle(500, 300, 12, 40, () => 0.2, false);
  assert.equal(scrollP.kind, "star");
  assert.equal(scrollP.ambient, false);

  const ambientP = createGlitterParticle(500, 300, 0, 0, () => 0.1, true);
  assert.equal(ambientP.kind, "star");
  assert.equal(ambientP.ambient, true);

  let particles = [scrollP, ambientP];
  for (let i = 0; i < 12; i++) {
    particles = stepGlitterParticles(particles, 1 / 60, 8);
  }
  assert.equal(particles.length, 2);
  assert.ok(particles[0].y > 300);
  assert.ok(particles[1].y > 300);
  assert.equal(particles[0].trail.length, 8);
  assert.equal(particles[1].trail.length, 5);

  for (let i = 0; i < 200; i++) {
    particles = stepGlitterParticles(particles, 1 / 60, 8);
  }
  assert.equal(particles.length, 0);
});

test("7 sitar strings slant upward left-to-right and detect vertical cursor crossings", () => {
  const geoms = computeSitarStringGeometries(1440, 900, 7);
  assert.equal(geoms.length, 7);
  for (const g of geoms) {
    assert.ok(g.y2 < g.y1);
  }

  const midY0 = getStringYAtX(geoms[0], 720);
  const midY1 = getStringYAtX(geoms[1], 720);
  const crossedDown = detectCrossedStrings(geoms, 720, midY0 - 20, midY1 + 20);
  assert.deepEqual(crossedDown, [0, 1]);

  const crossedUp = detectCrossedStrings(geoms, 720, midY1 + 20, midY0 - 20);
  assert.deepEqual(crossedUp, [1, 0]);

  let waves = createInitialStringWaves(7);
  waves[2] = pluckStringWave(waves[2], 1.0, 0.5);
  assert.ok(waves[2].amplitude > 10);
  assert.ok(waves[2].glow > 0.8);

  for (let i = 0; i < 120; i++) {
    waves = stepStringWaves(waves, 1 / 60);
  }
  assert.ok(waves[2].amplitude < 0.25);
});
