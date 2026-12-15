import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import {
  RAGA_YAMAN_SCALE,
  KOTO_MANDOLIN_SCALE,
  ONE_UI_EQ_BAR_COUNT,
  LOTUS_TIER_COUNTS,
  LOTUS_TOTAL_PETALS,
  LOTUS_STAMEN_COUNT,
  LOTUS_MOBILE_TIER_COUNTS,
  LOTUS_MOBILE_TOTAL_PETALS,
  LOTUS_MOBILE_STAMEN_COUNT,
  DEVOTIONAL_LYRIC_LINES,
  MEHFIL_MOMENTS,
  computeCanvasDpr,
  getGlitterParticleBudget,
  getRagaYamanNoteForStep,
  getRagaNoteForStringIndex,
  getKotoNoteForStep,
  getKotoNoteForStringIndex,
  getOneUiEqualizerBars,
  computeLotusCenterY,
  computeStageChoreography,
  computePetalIdleMotion,
  createInitialLotusWindState,
  stepLotusWindBend,
  localPetalToScreen,
  createGlitterParticle,
  stepGlitterParticles,
  computeSitarStringGeometries,
  getStringYAtX,
  createInitialStringWaves,
  pluckStringWave,
  stepStringWaves,
  detectCrossedStrings,
  computeCircularSeekProgress,
  computeArcDashOffset,
  stepTrackProgressBySeconds,
  formatTimeMMSS,
  getActiveLyricIndex,
} from "./stage-choreography";

test("Raga Yaman scale has 8 authentic Swaras with ascending & descending cycle", () => {
  assert.equal(RAGA_YAMAN_SCALE.length, 8);
  assert.deepEqual(
    RAGA_YAMAN_SCALE.map((n) => n.swara),
    ["Sa", "Re", "Ga", "Ma#", "Pa", "Dha", "Ni", "Taar Sa"]
  );
  assert.equal(getRagaYamanNoteForStep(0).swara, "Sa");
  assert.equal(getRagaYamanNoteForStep(7).swara, "Taar Sa");
  assert.equal(getRagaYamanNoteForStep(8).swara, "Ni");
  assert.equal(getRagaNoteForStringIndex(6).swara, "Sa");
  assert.equal(getRagaNoteForStringIndex(0).swara, "Ni");
});

test("Desktop lotus has 5 tiers (50 petals, 60 stamens); mobile lotus adapts to 4 tiers (34 petals, 36 stamens) with DPR & glitter caps", () => {
  const desktop = createInitialLotusWindState(202605, false);
  assert.equal(desktop.rotation, 0);
  assert.equal(desktop.tierCount, 5);
  assert.equal(desktop.petals.length, LOTUS_TOTAL_PETALS);
  assert.equal(desktop.stamens.length, LOTUS_STAMEN_COUNT);
  for (let tier = 0; tier < LOTUS_TIER_COUNTS.length; tier++) {
    assert.equal(
      desktop.petals.filter((p) => p.tier === tier).length,
      LOTUS_TIER_COUNTS[tier]
    );
  }

  const mobile = createInitialLotusWindState(202605, true);
  assert.equal(mobile.rotation, 0);
  assert.equal(mobile.tierCount, 4);
  assert.equal(mobile.petals.length, LOTUS_MOBILE_TOTAL_PETALS);
  assert.equal(mobile.stamens.length, LOTUS_MOBILE_STAMEN_COUNT);
  for (let tier = 0; tier < LOTUS_MOBILE_TIER_COUNTS.length; tier++) {
    assert.equal(
      mobile.petals.filter((p) => p.tier === tier).length,
      LOTUS_MOBILE_TIER_COUNTS[tier]
    );
  }

  // DPR caps: <= 1.35 on mobile (< 768px), <= 1.75 on desktop (>= 768px)
  assert.equal(computeCanvasDpr(3, 390), 1.35);
  assert.equal(computeCanvasDpr(2, 390), 1.35);
  assert.equal(computeCanvasDpr(1, 390), 1);
  assert.equal(computeCanvasDpr(3, 1440), 1.75);
  assert.equal(computeCanvasDpr(2, 1440), 1.75);
  assert.equal(computeCanvasDpr(1.5, 1440), 1.5);

  // Glitter particle budgets
  assert.equal(getGlitterParticleBudget(390), 55);
  assert.equal(getGlitterParticleBudget(1440), 140);
});

test("Continuous living idle motion produces radial breathing bloom wave and breeze ripple", () => {
  const innerT0 = computePetalIdleMotion(0.5, 4, 0, 0.24);
  const outerT0 = computePetalIdleMotion(0.5, 0, 0, 1.0);
  const outerT1 = computePetalIdleMotion(1.8, 0, 0, 1.0);

  assert.notEqual(innerT0.bloomWave, outerT0.bloomWave);
  assert.notEqual(outerT0.bloomLengthScale, outerT1.bloomLengthScale);
  assert.ok(Math.abs(outerT0.idleBendX - outerT1.idleBendX) > 0.5);
});

test("Downward aerodynamic wind bends BOTH left and right petals downward (+Y screen), outer deeper than inner, then rebounds", () => {
  let state = createInitialLotusWindState(202605, false);
  const baseRadius = 300;
  const cx = 720;
  const cy = 441;

  const rightOuter = state.petals
    .filter((p) => p.tier === 0)
    .reduce((best, p) =>
      Math.abs(p.theta - Math.PI / 2) < Math.abs(best.theta - Math.PI / 2) ? p : best
    );
  const leftOuter = state.petals
    .filter((p) => p.tier === 0)
    .reduce((best, p) =>
      Math.abs(p.theta - (3 * Math.PI) / 2) < Math.abs(best.theta - (3 * Math.PI) / 2) ? p : best
    );
  const rightInner = state.petals
    .filter((p) => p.tier === 4)
    .reduce((best, p) =>
      Math.abs(p.theta - Math.PI / 2) < Math.abs(best.theta - Math.PI / 2) ? p : best
    );

  const restRightTip = localPetalToScreen(cx, cy, rightOuter.theta, 0, -baseRadius * rightOuter.outerRatio);
  const restLeftTip = localPetalToScreen(cx, cy, leftOuter.theta, 0, -baseRadius * leftOuter.outerRatio);

  for (let i = 0; i < 14; i++) {
    state = stepLotusWindBend(state, 1800, 0.016);
  }
  assert.equal(state.rotation, 0);

  const bentRight = state.petals.find((p) => p.id === rightOuter.id)!;
  const bentLeft = state.petals.find((p) => p.id === leftOuter.id)!;
  const bentInner = state.petals.find((p) => p.id === rightInner.id)!;

  const bentRightTip = localPetalToScreen(
    cx,
    cy,
    bentRight.theta,
    bentRight.bendX,
    -baseRadius * bentRight.outerRatio + bentRight.bendY
  );
  const bentLeftTip = localPetalToScreen(
    cx,
    cy,
    bentLeft.theta,
    bentLeft.bendX,
    -baseRadius * bentLeft.outerRatio + bentLeft.bendY
  );

  assert.ok(bentRightTip.y > restRightTip.y + 8);
  assert.ok(bentLeftTip.y > restLeftTip.y + 8);
  assert.ok(Math.hypot(bentRight.bendX, bentRight.bendY) > Math.hypot(bentInner.bendX, bentInner.bendY) * 1.8);

  for (let i = 0; i < 180; i++) {
    state = stepLotusWindBend(state, 0, 0.016);
  }
  const settledRight = state.petals.find((p) => p.id === rightOuter.id)!;
  assert.ok(Math.hypot(settledRight.bendX, settledRight.bendY) < 0.2);
});

test("Lotus rises upward with scroll (height * 0.49 - smoothScrollY * 0.88) instead of fading in place, while sitar strings emerge at Section [01]", () => {
  const vh = 900;
  const sectionOneTop = 920;
  const radius = vh * 0.38;

  const hero = computeStageChoreography(0, sectionOneTop, vh, radius);
  assert.equal(hero.lotusCenterY, computeLotusCenterY(vh, 0));
  assert.equal(hero.lotusOpacity, 1);
  assert.equal(hero.lotusVisible, true);
  assert.equal(hero.sitarReveal, 0);
  assert.equal(hero.stage, "lotus");

  const rising = computeStageChoreography(400, sectionOneTop, vh, radius);
  assert.ok(rising.lotusCenterY < hero.lotusCenterY - 300);
  assert.equal(rising.lotusOpacity, 1);
  assert.equal(rising.lotusVisible, true);

  const sectionOne = computeStageChoreography(1350, sectionOneTop, vh, radius);
  assert.equal(sectionOne.lotusVisible, false);
  assert.equal(sectionOne.lotusOpacity, 0);
  assert.equal(sectionOne.sitarReveal, 1);
  assert.equal(sectionOne.stage, "sitar");
});

test("Golden glitter particles emit with trails (ambient & scroll flex), drift gently downward, and expire cleanly", () => {
  let particles = [
    createGlitterParticle(500, 300, 20, 45, () => 0.2, false),
    createGlitterParticle(520, 310, 0, 12, () => 0.6, true),
  ];

  for (let i = 0; i < 12; i++) {
    particles = stepGlitterParticles(particles, 0.02, 8);
  }
  assert.equal(particles.length, 2);
  assert.ok(particles[0].y > 304);
  assert.ok(particles[0].trail.length >= 6);

  for (let i = 0; i < 200; i++) {
    particles = stepGlitterParticles(particles, 0.03, 8);
  }
  assert.equal(particles.length, 0);
});

test("7 sitar strings slant upward left-to-right and detect vertical cursor crossings", () => {
  const geoms = computeSitarStringGeometries(1440, 900, 7);
  assert.equal(geoms.length, 7);
  for (const g of geoms) {
    assert.ok(g.y2 < g.y1);
  }

  const y0 = getStringYAtX(geoms[0], 720);
  const y2 = getStringYAtX(geoms[2], 720);
  assert.deepEqual(detectCrossedStrings(geoms, 720, y0 - 15, y2 + 15), [0, 1, 2]);
  assert.deepEqual(detectCrossedStrings(geoms, 720, y2 + 15, y0 - 15), [2, 1, 0]);

  let waves = createInitialStringWaves(7);
  waves[3] = pluckStringWave(waves[3], 1, 0.5);
  assert.ok(waves[3].amplitude >= 10);
  for (let i = 0; i < 160; i++) {
    waves = stepStringWaves(waves, 0.02);
  }
  assert.equal(waves[3].amplitude, 0);
});

test("Sacred Jharokha Swara-Chakra circular seek, ±10s skip, formatting, and Devanagari lyrics work accurately", () => {
  // 12 o'clock -> 0%, 3 o'clock -> 25%, 6 o'clock -> 50%, 9 o'clock -> 75%
  assert.ok(Math.abs(computeCircularSeekProgress(100, 100, 100, 20) - 0) < 0.01);
  assert.ok(Math.abs(computeCircularSeekProgress(100, 100, 180, 100) - 25) < 0.01);
  assert.ok(Math.abs(computeCircularSeekProgress(100, 100, 100, 180) - 50) < 0.01);
  assert.ok(Math.abs(computeCircularSeekProgress(100, 100, 20, 100) - 75) < 0.01);

  // SVG stroke-dashoffset math
  assert.equal(computeArcDashOffset(600, 0), 600);
  assert.equal(computeArcDashOffset(600, 50), 300);
  assert.equal(computeArcDashOffset(600, 100), 0);

  // ±10s skip clamping on 228s song ("Ram Aayenge")
  assert.equal(stepTrackProgressBySeconds(0, -10, 228), 0);
  const plus10 = stepTrackProgressBySeconds(0, 10, 228);
  assert.ok(Math.abs(plus10 - (10 / 228) * 100) < 0.01);
  assert.equal(stepTrackProgressBySeconds(99, 10, 228), 100);

  // Time formatting & lyric cycling
  assert.equal(formatTimeMMSS(0), "00:00");
  assert.equal(formatTimeMMSS(228), "03:48");
  assert.equal(getActiveLyricIndex(0), 0);
  assert.equal(DEVOTIONAL_LYRIC_LINES[0], "मेरी झोपड़ी के भाग आज खुल जाएंगे, राम आएंगे...");
  assert.ok(getActiveLyricIndex(65) > 0);

  // Mehfil Moments strip has 3 curated performance cards
  assert.equal(MEHFIL_MOMENTS.length, 3);
  assert.deepEqual(
    MEHFIL_MOMENTS.map((m) => `${m.indexLabel}. ${m.title}`),
    [
      "01. Navratri Garba Night",
      "02. Morning Santvani Sabha",
      "03. Raga Yaman Mehfil",
    ]
  );
});

test("Japanese Koto / Mandolin higher-octave scale has 9 sweet notes (D4..A5) and clean sine+triangle synthesis without sawtooth buzz", () => {
  assert.equal(KOTO_MANDOLIN_SCALE.length, 9);
  assert.deepEqual(
    KOTO_MANDOLIN_SCALE.map((n) => n.note),
    ["D4", "E4", "F4", "A4", "Bb4", "D5", "E5", "F5", "A5"]
  );
  for (let i = 1; i < KOTO_MANDOLIN_SCALE.length; i++) {
    assert.ok(KOTO_MANDOLIN_SCALE[i].freqHz > KOTO_MANDOLIN_SCALE[i - 1].freqHz);
  }
  assert.equal(getKotoNoteForStep(0).note, "D4");
  assert.equal(getKotoNoteForStep(8).note, "A5");
  assert.equal(getKotoNoteForStep(9).note, "F5");
  assert.equal(getKotoNoteForStringIndex(6).note, "D4");
  assert.equal(getKotoNoteForStringIndex(0).note, "A5");

  const audioSrc = fs.readFileSync(path.join(process.cwd(), "lib/sitar-audio.ts"), "utf8");
  assert.equal(audioSrc.includes('"sawtooth"') || audioSrc.includes("'sawtooth'"), false);
  assert.equal(audioSrc.includes("createWaveShaper"), false);
  assert.ok(audioSrc.includes("1.006"));
  assert.ok(audioSrc.includes('"lowpass"') || audioSrc.includes("'lowpass'"));
});

test("Samsung One UI 9.5 equalizer produces 20 symmetrical tapered capsule bars with warm luminous center core", () => {
  assert.equal(ONE_UI_EQ_BAR_COUNT, 20);
  const bars = getOneUiEqualizerBars();
  assert.equal(bars.length, 20);

  for (let i = 0; i < 10; i++) {
    const left = bars[i];
    const right = bars[19 - i];
    assert.equal(left.idleScale, right.idleScale);
    assert.equal(left.minActiveScale, right.minActiveScale);
    assert.equal(left.maxActiveScale, right.maxActiveScale);
    assert.equal(left.opacity, right.opacity);
    assert.equal(left.isCoreGlow, right.isCoreGlow);
  }

  // Center bars must be taller, brighter, and carry warm glow compared to outer edges
  assert.ok(bars[9].idleScale > bars[0].idleScale * 2);
  assert.ok(bars[9].maxActiveScale > bars[0].maxActiveScale * 1.5);
  assert.ok(bars[9].opacity > bars[0].opacity * 2);
  assert.equal(bars[9].isCoreGlow, true);
  assert.equal(bars[10].isCoreGlow, true);
  assert.equal(bars[0].isCoreGlow, false);
  assert.equal(bars[19].isCoreGlow, false);
});

