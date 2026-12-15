export interface RagaNote {
  index: number;
  stringIndex: number; // 0 (top/brightest) .. 6 (bottom/deepest)
  swara: string;
  devanagari: string;
  raga: string;
  note: string;
  octaveNote: string;
  freqHz: number;
}

/**
 * Raga Yaman (Kalyan Thaat) ascending scale:
 * Sa, Re, Ga, Ma# (Tivra Madhyam), Pa, Dha, Ni, Taar Sa
 * Tuned around D3..D4 for warm acoustic sitar body and crystalline overtones.
 */
export const RAGA_YAMAN_SCALE: readonly RagaNote[] = [
  {
    index: 0,
    stringIndex: 6,
    swara: "Sa",
    devanagari: "सा",
    raga: "Raga Yaman",
    note: "D3",
    octaveNote: "D4",
    freqHz: 146.83,
  },
  {
    index: 1,
    stringIndex: 5,
    swara: "Re",
    devanagari: "रे",
    raga: "Raga Yaman",
    note: "E3",
    octaveNote: "E4",
    freqHz: 164.81,
  },
  {
    index: 2,
    stringIndex: 4,
    swara: "Ga",
    devanagari: "ग",
    raga: "Raga Yaman",
    note: "F#3",
    octaveNote: "F#4",
    freqHz: 185.0,
  },
  {
    index: 3,
    stringIndex: 3,
    swara: "Ma#",
    devanagari: "म तीव्र",
    raga: "Raga Yaman",
    note: "G#3",
    octaveNote: "G#4",
    freqHz: 207.65,
  },
  {
    index: 4,
    stringIndex: 2,
    swara: "Pa",
    devanagari: "प",
    raga: "Raga Yaman",
    note: "A3",
    octaveNote: "A4",
    freqHz: 220.0,
  },
  {
    index: 5,
    stringIndex: 1,
    swara: "Dha",
    devanagari: "ध",
    raga: "Raga Yaman",
    note: "B3",
    octaveNote: "B4",
    freqHz: 246.94,
  },
  {
    index: 6,
    stringIndex: 0,
    swara: "Ni",
    devanagari: "नि",
    raga: "Raga Yaman",
    note: "C#4",
    octaveNote: "C#5",
    freqHz: 277.18,
  },
  {
    index: 7,
    stringIndex: 0,
    swara: "Taar Sa",
    devanagari: "सां",
    raga: "Raga Yaman",
    note: "D4",
    octaveNote: "D5",
    freqHz: 293.66,
  },
] as const;

export const RAGA_YAMAN_CYCLE: readonly number[] = [
  0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1,
];

export function getRagaYamanNoteForStep(step: number): RagaNote {
  const len = RAGA_YAMAN_CYCLE.length;
  const wrapped = ((Math.trunc(step) % len) + len) % len;
  return RAGA_YAMAN_SCALE[RAGA_YAMAN_CYCLE[wrapped]];
}

export function getRagaNoteForStringIndex(stringIndex: number): RagaNote {
  const clamped = Math.max(0, Math.min(6, Math.round(stringIndex)));
  const scaleIdx = 6 - clamped;
  return RAGA_YAMAN_SCALE[scaleIdx];
}

/**
 * Bright, sweet crystalline Japanese Koto / Mandolin scale (Hirajoshi pentatonic)
 * in higher octave: D4, E4, F4, A4, Bb4, D5, E5, F5, A5.
 */
export const KOTO_MANDOLIN_SCALE: readonly RagaNote[] = [
  {
    index: 0,
    stringIndex: 6,
    swara: "D4",
    devanagari: "D4",
    raga: "Koto Hirajoshi",
    note: "D4",
    octaveNote: "D5",
    freqHz: 293.66,
  },
  {
    index: 1,
    stringIndex: 5,
    swara: "E4",
    devanagari: "E4",
    raga: "Koto Hirajoshi",
    note: "E4",
    octaveNote: "E5",
    freqHz: 329.63,
  },
  {
    index: 2,
    stringIndex: 4,
    swara: "F4",
    devanagari: "F4",
    raga: "Koto Hirajoshi",
    note: "F4",
    octaveNote: "F5",
    freqHz: 349.23,
  },
  {
    index: 3,
    stringIndex: 3,
    swara: "A4",
    devanagari: "A4",
    raga: "Koto Hirajoshi",
    note: "A4",
    octaveNote: "A5",
    freqHz: 440.0,
  },
  {
    index: 4,
    stringIndex: 2,
    swara: "Bb4",
    devanagari: "Bb4",
    raga: "Koto Hirajoshi",
    note: "Bb4",
    octaveNote: "Bb5",
    freqHz: 466.16,
  },
  {
    index: 5,
    stringIndex: 1,
    swara: "D5",
    devanagari: "D5",
    raga: "Koto Hirajoshi",
    note: "D5",
    octaveNote: "D6",
    freqHz: 587.33,
  },
  {
    index: 6,
    stringIndex: 0,
    swara: "E5",
    devanagari: "E5",
    raga: "Koto Hirajoshi",
    note: "E5",
    octaveNote: "E6",
    freqHz: 659.25,
  },
  {
    index: 7,
    stringIndex: 0,
    swara: "F5",
    devanagari: "F5",
    raga: "Koto Hirajoshi",
    note: "F5",
    octaveNote: "F6",
    freqHz: 698.46,
  },
  {
    index: 8,
    stringIndex: 0,
    swara: "A5",
    devanagari: "A5",
    raga: "Koto Hirajoshi",
    note: "A5",
    octaveNote: "A6",
    freqHz: 880.0,
  },
] as const;

export const KOTO_MANDOLIN_CYCLE: readonly number[] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1,
];

export function getKotoNoteForStep(step: number): RagaNote {
  const len = KOTO_MANDOLIN_CYCLE.length;
  const wrapped = ((Math.trunc(step) % len) + len) % len;
  return KOTO_MANDOLIN_SCALE[KOTO_MANDOLIN_CYCLE[wrapped]];
}

export function getKotoNoteForStringIndex(stringIndex: number): RagaNote {
  const clamped = Math.max(0, Math.min(6, Math.round(stringIndex)));
  // Map bottom string (6) -> D4 up to top string (0) -> F5/A5 sparkle
  const stringMap = [8, 6, 5, 4, 3, 2, 0] as const;
  return KOTO_MANDOLIN_SCALE[stringMap[clamped]];
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

// ---------------------------------------------------------------------------
// 4GB RAM Mobile Performance Budgets (DPR Cap, Adaptive Tier/Glitter Budgets)
// ---------------------------------------------------------------------------

/**
 * Caps canvas DPR to cut mobile GPU fill-rate by ~75% without losing crispness:
 * - Mobile (`< 768px`): max 1.35
 * - Desktop (`>= 768px`): max 1.75
 */
export function computeCanvasDpr(devicePixelRatio: number, viewportWidth: number): number {
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(safeDpr, viewportWidth < 768 ? 1.35 : 1.75);
}

/** Max glitter particles allowed on screen: 55 on mobile (< 768px), 140 on desktop */
export function getGlitterParticleBudget(viewportWidth: number): number {
  return viewportWidth < 768 ? 55 : 140;
}

export interface StageChoreography {
  /** Lotus vertical center in viewport px: rises upward with scroll instead of fading in place */
  lotusCenterY: number;
  /** Whether any part of the lotus is within the viewport */
  lotusVisible: boolean;
  /** Kept solid (1.0) while rising out past the top edge, only culling cleanly once off-screen */
  lotusOpacity: number;
  /** 0 in hero -> 1 as entering Section [01] and beyond */
  sitarReveal: number;
  stage: "lotus" | "transition" | "sitar";
}

/**
 * Computes vertical viewport center of the golden lotus as it rises upward along with scroll:
 * `lotusCenterY = height * 0.49 - smoothScrollY * 0.88`
 */
export function computeLotusCenterY(viewportHeight: number, smoothScrollY: number): number {
  return viewportHeight * 0.49 - smoothScrollY * 0.88;
}

/**
 * Computes the two-stage scroll choreography:
 * Stage 1 (Hero): Sculpted 3D Golden Padma Lotus rises gracefully upward out past the top edge
 *   (`lotusCenterY = height * 0.49 - smoothScrollY * 0.88`) instead of fading out in place.
 * Stage 2 (Section [01] to end): 7 metallic golden sitar strings sweep in from left edge and lock statically.
 */
export function computeStageChoreography(
  smoothScrollY: number,
  sectionOneTop: number,
  viewportHeight: number,
  lotusRadius = viewportHeight * 0.38
): StageChoreography {
  const safeVH = Math.max(320, viewportHeight);
  const safeAnchor = Math.max(safeVH * 0.72, sectionOneTop);
  const lotusCenterY = computeLotusCenterY(safeVH, smoothScrollY);

  const bottomEdgeY = lotusCenterY + lotusRadius * 1.24;
  const lotusVisible = bottomEdgeY > -40;
  const lotusOpacity = lotusVisible ? 1 : 0;

  const sitarStart = Math.max(180, safeAnchor - safeVH * 0.44);
  const sitarEnd = Math.max(sitarStart + 220, safeAnchor + safeVH * 0.12);
  const sitarT = (smoothScrollY - sitarStart) / (sitarEnd - sitarStart);
  const sitarReveal = smoothstep(sitarT);

  let stage: StageChoreography["stage"] = "transition";
  if (sitarReveal < 0.05 && lotusVisible) {
    stage = "lotus";
  } else if (sitarReveal > 0.85 && !lotusVisible) {
    stage = "sitar";
  }

  return { lotusCenterY, lotusVisible, lotusOpacity, sitarReveal, stage };
}

// ---------------------------------------------------------------------------
// Adaptive Golden Padma Lotus:
// - Desktop (>= 768px): 5 tiers / 50 petals (14 + 12 + 10 + 8 + 6) + 60 S-curved stamens
// - Mobile (< 768px):   4 tiers / 34 petals (12 + 10 + 7 + 5) + 36 S-curved stamens (60fps on 4GB RAM)
// ZERO rotation — stationary angular mounting + living idle bloom/breeze + downward scroll wind-bend
// ---------------------------------------------------------------------------

export const LOTUS_TIER_COUNTS = [14, 12, 10, 8, 6] as const;
export const LOTUS_TOTAL_PETALS = 50;
export const LOTUS_STAMEN_COUNT = 60;

export const LOTUS_MOBILE_TIER_COUNTS = [12, 10, 7, 5] as const;
export const LOTUS_MOBILE_TOTAL_PETALS = 34;
export const LOTUS_MOBILE_STAMEN_COUNT = 36;

export interface PetalSpec {
  id: number;
  tier: 0 | 1 | 2 | 3 | 4; // 0 = outermost guard, highest = innermost crown
  /** Stationary mounting angle (rad): 0 = straight up (-Y), +PI/2 = right (+X), -PI/2 = left (-X) */
  theta: number;
  innerRatio: number;
  outerRatio: number;
  halfWidthRatio: number;
  leftFullness: number;
  rightFullness: number;
  tipRecurve: number;
  shadeBias: number;
  compliance: number;
  stiffness: number;
  damping: number;
  maxBendPx: number;
  bendX: number;
  velX: number;
  bendY: number;
  velY: number;
  tipSpeed: number;
}

export interface StamenSpec {
  id: number;
  ring: 0 | 1;
  theta: number;
  innerRatio: number;
  outerRatio: number;
  sCurveAmp: number;
  sCurveSign: 1 | -1;
  compliance: number;
  stiffness: number;
  damping: number;
  bendX: number;
  velX: number;
  bendY: number;
  velY: number;
}

export interface LotusWindState {
  /** Strictly 0 — lotus never rotates clockwise or counter-clockwise */
  rotation: 0;
  tierCount: 4 | 5;
  isMobile: boolean;
  petals: PetalSpec[];
  stamens: StamenSpec[];
}

export interface IdleMotionSample {
  bloomWave: number;
  breezeWave: number;
  bloomLengthScale: number;
  idleBendX: number;
  idleBendY: number;
  sheenWave: number;
}

export function computePetalIdleMotion(
  timeSec: number,
  tierIdx: number,
  petalAngle: number,
  compliance: number,
  maxTierIdx = 4
): IdleMotionSample {
  const outwardTierIdx = Math.max(0, maxTierIdx - tierIdx);
  const bloomWave = Math.sin(timeSec * 1.4 - outwardTierIdx * 0.55);
  const breezeWave = Math.sin(timeSec * 1.65 + petalAngle * 2.0);
  const sheenWave = Math.sin(timeSec * 0.9 - petalAngle * 1.5 - outwardTierIdx * 0.45);

  const bloomLengthScale = 1 + bloomWave * (0.022 + compliance * 0.024);
  const idleBendX = breezeWave * (2.2 + compliance * 5.4);
  const idleBendY =
    -bloomWave * (1.2 + compliance * 3.4) +
    Math.cos(timeSec * 1.65 + petalAngle * 2.0) * (0.9 + compliance * 1.8);

  return {
    bloomWave,
    breezeWave,
    bloomLengthScale,
    idleBendX,
    idleBendY,
    sheenWave,
  };
}

export function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function projectDownwardWindToLocal(
  theta: number,
  windForceY: number
): { fx: number; fy: number } {
  return {
    fx: windForceY * Math.sin(theta),
    fy: windForceY * Math.cos(theta),
  };
}

export function localPetalToScreen(
  cx: number,
  cy: number,
  theta: number,
  lx: number,
  ly: number
): { x: number; y: number } {
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  return {
    x: cx + lx * cosT - ly * sinT,
    y: cy + lx * sinT + ly * cosT,
  };
}

export function createInitialLotusWindState(seed = 202605, isMobile = false): LotusWindState {
  const rand = createSeededRandom(seed);

  const desktopTierConfigs: ReadonlyArray<{
    tier: 0 | 1 | 2 | 3 | 4;
    count: number;
    angleOffset: number;
    innerRatio: number;
    outerRatio: number;
    halfWidthRatio: number;
    compliance: number;
    stiffness: number;
    damping: number;
    maxBendPx: number;
  }> = [
    {
      tier: 0,
      count: LOTUS_TIER_COUNTS[0],
      angleOffset: Math.PI / 14,
      innerRatio: 0.39,
      outerRatio: 1.06,
      halfWidthRatio: 0.228,
      compliance: 1.0,
      stiffness: 36,
      damping: 5.2,
      maxBendPx: 46,
    },
    {
      tier: 1,
      count: LOTUS_TIER_COUNTS[1],
      angleOffset: 0,
      innerRatio: 0.32,
      outerRatio: 0.9,
      halfWidthRatio: 0.224,
      compliance: 0.78,
      stiffness: 46,
      damping: 5.9,
      maxBendPx: 36,
    },
    {
      tier: 2,
      count: LOTUS_TIER_COUNTS[2],
      angleOffset: Math.PI / 10,
      innerRatio: 0.25,
      outerRatio: 0.74,
      halfWidthRatio: 0.212,
      compliance: 0.56,
      stiffness: 58,
      damping: 6.7,
      maxBendPx: 27,
    },
    {
      tier: 3,
      count: LOTUS_TIER_COUNTS[3],
      angleOffset: Math.PI / 8,
      innerRatio: 0.2,
      outerRatio: 0.58,
      halfWidthRatio: 0.192,
      compliance: 0.38,
      stiffness: 72,
      damping: 7.6,
      maxBendPx: 19,
    },
    {
      tier: 4,
      count: LOTUS_TIER_COUNTS[4],
      angleOffset: Math.PI / 6,
      innerRatio: 0.16,
      outerRatio: 0.43,
      halfWidthRatio: 0.166,
      compliance: 0.24,
      stiffness: 90,
      damping: 8.6,
      maxBendPx: 13,
    },
  ];

  // Mobile 4-tier / 34-petal configuration (12 + 10 + 7 + 5) for locked 60fps on 4GB RAM smartphones
  const mobileTierConfigs: ReadonlyArray<{
    tier: 0 | 1 | 2 | 3 | 4;
    count: number;
    angleOffset: number;
    innerRatio: number;
    outerRatio: number;
    halfWidthRatio: number;
    compliance: number;
    stiffness: number;
    damping: number;
    maxBendPx: number;
  }> = [
    {
      tier: 0,
      count: LOTUS_MOBILE_TIER_COUNTS[0],
      angleOffset: Math.PI / 12,
      innerRatio: 0.37,
      outerRatio: 1.05,
      halfWidthRatio: 0.25,
      compliance: 1.0,
      stiffness: 38,
      damping: 5.4,
      maxBendPx: 40,
    },
    {
      tier: 1,
      count: LOTUS_MOBILE_TIER_COUNTS[1],
      angleOffset: 0,
      innerRatio: 0.29,
      outerRatio: 0.85,
      halfWidthRatio: 0.238,
      compliance: 0.72,
      stiffness: 50,
      damping: 6.2,
      maxBendPx: 30,
    },
    {
      tier: 2,
      count: LOTUS_MOBILE_TIER_COUNTS[2],
      angleOffset: Math.PI / 7,
      innerRatio: 0.22,
      outerRatio: 0.65,
      halfWidthRatio: 0.215,
      compliance: 0.48,
      stiffness: 66,
      damping: 7.1,
      maxBendPx: 21,
    },
    {
      tier: 3,
      count: LOTUS_MOBILE_TIER_COUNTS[3],
      angleOffset: Math.PI / 5,
      innerRatio: 0.16,
      outerRatio: 0.46,
      halfWidthRatio: 0.184,
      compliance: 0.26,
      stiffness: 86,
      damping: 8.4,
      maxBendPx: 13,
    },
  ];

  const tierConfigs = isMobile ? mobileTierConfigs : desktopTierConfigs;
  const petals: PetalSpec[] = [];
  let petalId = 0;

  for (const cfg of tierConfigs) {
    const step = (Math.PI * 2) / cfg.count;
    for (let i = 0; i < cfg.count; i++) {
      const angleJitter = (rand() - 0.5) * 0.04;
      const lengthJitter = 1 + (rand() - 0.5) * 0.055;
      const widthJitter = 1 + (rand() - 0.5) * 0.065;
      const springJitter = 1 + (rand() - 0.5) * 0.14;

      petals.push({
        id: petalId++,
        tier: cfg.tier,
        theta: cfg.angleOffset + i * step + angleJitter,
        innerRatio: cfg.innerRatio,
        outerRatio: cfg.outerRatio * lengthJitter,
        halfWidthRatio: cfg.halfWidthRatio * widthJitter,
        leftFullness: 0.95 + rand() * 0.1,
        rightFullness: 0.95 + rand() * 0.1,
        tipRecurve: (rand() - 0.5) * 0.085,
        shadeBias: (rand() - 0.5) * 0.12,
        compliance: cfg.compliance * (0.93 + rand() * 0.14),
        stiffness: cfg.stiffness * springJitter,
        damping: cfg.damping * (0.94 + rand() * 0.12),
        maxBendPx: cfg.maxBendPx,
        bendX: 0,
        velX: 0,
        bendY: 0,
        velY: 0,
        tipSpeed: 0,
      });
    }
  }

  const totalStamens = isMobile ? LOTUS_MOBILE_STAMEN_COUNT : LOTUS_STAMEN_COUNT;
  const stamens: StamenSpec[] = [];
  const perRing = totalStamens / 2;
  const ringStep = (Math.PI * 2) / perRing;
  let stamenId = 0;

  for (let ring = 0 as 0 | 1; ring <= 1; ring = (ring + 1) as 0 | 1) {
    const angleOffset = ring === 0 ? 0 : ringStep * 0.5;
    for (let i = 0; i < perRing; i++) {
      stamens.push({
        id: stamenId++,
        ring,
        theta: angleOffset + i * ringStep + (rand() - 0.5) * 0.025,
        innerRatio: ring === 0 ? 0.148 : 0.142,
        outerRatio: (ring === 0 ? 0.292 : 0.244) * (0.95 + rand() * 0.09),
        sCurveAmp: (0.015 + rand() * 0.012) * (ring === 0 ? 1.05 : 0.88),
        sCurveSign: (i + ring) % 2 === 0 ? 1 : -1,
        compliance: (ring === 0 ? 0.58 : 0.44) + rand() * 0.14,
        stiffness: 58 + rand() * 14,
        damping: 6.0 + rand() * 1.0,
        bendX: 0,
        velX: 0,
        bendY: 0,
        velY: 0,
      });
    }
  }

  return {
    rotation: 0,
    tierCount: isMobile ? 4 : 5,
    isMobile,
    petals,
    stamens,
  };
}

export function stepLotusWindBend(
  state: LotusWindState,
  scrollVelocityPxPerSec: number,
  dt: number
): LotusWindState {
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.045);
  const clampedVel = clamp(scrollVelocityPxPerSec, -2800, 2800);

  const directionalScale = clampedVel >= 0 ? 1.0 : 0.55;
  const windForceY = (clampedVel / 1000) * 1650 * directionalScale;

  const nextPetals = state.petals.map((p) => {
    const { fx, fy } = projectDownwardWindToLocal(p.theta, windForceY * p.compliance);

    const ax = -p.stiffness * p.bendX - p.damping * p.velX + fx;
    const ay = -p.stiffness * 1.15 * p.bendY - p.damping * 1.08 * p.velY + fy * 0.62;

    let velX = p.velX + ax * clampedDt;
    let velY = p.velY + ay * clampedDt;
    let bendX = p.bendX + velX * clampedDt;
    let bendY = p.bendY + velY * clampedDt;

    const mag = Math.hypot(bendX, bendY);
    if (mag > p.maxBendPx) {
      const scale = p.maxBendPx / mag;
      bendX *= scale;
      bendY *= scale;
      velX *= 0.6;
      velY *= 0.6;
    }

    if (
      Math.abs(windForceY) < 1 &&
      Math.abs(bendX) < 0.03 &&
      Math.abs(bendY) < 0.03 &&
      Math.abs(velX) < 0.1 &&
      Math.abs(velY) < 0.1
    ) {
      bendX = 0;
      bendY = 0;
      velX = 0;
      velY = 0;
    }

    const tipSpeed = Math.hypot(velX, velY);

    return {
      ...p,
      bendX,
      velX,
      bendY,
      velY,
      tipSpeed,
    };
  });

  const nextStamens = state.stamens.map((s) => {
    const { fx, fy } = projectDownwardWindToLocal(s.theta, windForceY * s.compliance * 0.42);
    const ax = -s.stiffness * s.bendX - s.damping * s.velX + fx;
    const ay = -s.stiffness * 1.2 * s.bendY - s.damping * 1.1 * s.velY + fy * 0.5;

    let velX = s.velX + ax * clampedDt;
    let velY = s.velY + ay * clampedDt;
    let bendX = clamp(s.bendX + velX * clampedDt, -11, 11);
    let bendY = clamp(s.bendY + velY * clampedDt, -9, 9);

    if (
      Math.abs(windForceY) < 1 &&
      Math.abs(bendX) < 0.025 &&
      Math.abs(bendY) < 0.025 &&
      Math.abs(velX) < 0.08 &&
      Math.abs(velY) < 0.08
    ) {
      bendX = 0;
      bendY = 0;
      velX = 0;
      velY = 0;
    }

    return {
      ...s,
      bendX,
      velX,
      bendY,
      velY,
    };
  });

  return {
    ...state,
    rotation: 0,
    petals: nextPetals,
    stamens: nextStamens,
  };
}

// ---------------------------------------------------------------------------
// Golden Glitter Trace Particle System (Ambient Motes + Scroll Flex Trails)
// ---------------------------------------------------------------------------

export interface GlitterTrailPoint {
  x: number;
  y: number;
}

export interface GlitterParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxLife: number;
  size: number;
  kind: "dust" | "star";
  ambient: boolean;
  twinklePhase: number;
  twinkleSpeed: number;
  swayPhase: number;
  hueShift: number;
  trail: GlitterTrailPoint[];
}

export function createGlitterParticle(
  x: number,
  y: number,
  tipVx: number,
  tipVy: number,
  rand: () => number = Math.random,
  ambient = false
): GlitterParticle {
  const isStar = rand() < (ambient ? 0.28 : 0.38);
  return {
    x,
    y,
    vx: ambient ? (rand() - 0.5) * 14 : tipVx * 0.14 + (rand() - 0.5) * 28,
    vy: ambient ? 10 + rand() * 16 : Math.max(20, tipVy * 0.14 + 32 + rand() * 38),
    age: 0,
    maxLife: ambient
      ? 1.5 + rand() * 1.1
      : isStar
      ? 0.88 + rand() * 0.45
      : 0.68 + rand() * 0.45,
    size: ambient
      ? isStar
        ? 2.0 + rand() * 1.6
        : 0.9 + rand() * 1.1
      : isStar
      ? 2.8 + rand() * 2.4
      : 1.1 + rand() * 1.4,
    kind: isStar ? "star" : "dust",
    ambient,
    twinklePhase: rand() * Math.PI * 2,
    twinkleSpeed: ambient ? 4.5 + rand() * 4 : 7.5 + rand() * 8,
    swayPhase: rand() * Math.PI * 2,
    hueShift: rand(),
    trail: [{ x, y }],
  };
}

export function stepGlitterParticles(
  particles: GlitterParticle[],
  dt: number,
  maxTrailLength = 9
): GlitterParticle[] {
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.045);
  const next: GlitterParticle[] = [];

  for (const p of particles) {
    const age = p.age + clampedDt;
    if (age >= p.maxLife) continue;

    const swayAccel = Math.sin(p.swayPhase + age * (p.ambient ? 2.8 : 4.6)) * (p.ambient ? 9 : 14);
    const vx = p.vx * Math.exp(-(p.ambient ? 1.2 : 2.1) * clampedDt) + swayAccel * clampedDt;
    const vy = p.vy * Math.exp(-0.85 * clampedDt) + (p.ambient ? 6 : 24) * clampedDt;

    const x = p.x + vx * clampedDt;
    const y = p.y + vy * clampedDt;

    const cap = p.ambient ? Math.min(5, maxTrailLength) : maxTrailLength;
    const trail =
      p.trail.length >= cap
        ? [...p.trail.slice(1), { x, y }]
        : [...p.trail, { x, y }];

    next.push({
      ...p,
      x,
      y,
      vx,
      vy,
      age,
      trail,
    });
  }

  return next;
}

// ---------------------------------------------------------------------------
// Stage 2: 7 Horizontal-Slanted Vibrating Sitar Strings
// ---------------------------------------------------------------------------

export interface SitarStringGeometry {
  index: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
}

export function computeSitarStringGeometries(
  width: number,
  height: number,
  count = 7
): SitarStringGeometry[] {
  const safeW = Math.max(320, width);
  const safeH = Math.max(320, height);
  const isMobile = safeW < 768;

  const bandTop = safeH * (isMobile ? 0.24 : 0.22);
  const bandBottom = safeH * (isMobile ? 0.8 : 0.82);
  const slantRise = Math.min(safeH * 0.14, safeW * (isMobile ? 0.12 : 0.085));

  const geometries: SitarStringGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const baseY = bandTop + t * (bandBottom - bandTop);
    const y1 = baseY + slantRise * 0.5;
    const y2 = baseY - slantRise * 0.5;
    const thickness = 0.95 + t * 0.95;

    geometries.push({
      index: i,
      x1: 0,
      y1,
      x2: safeW,
      y2,
      thickness,
    });
  }
  return geometries;
}

export function getStringYAtX(geom: SitarStringGeometry, x: number): number {
  const span = Math.max(1, geom.x2 - geom.x1);
  const u = clamp((x - geom.x1) / span, 0, 1);
  return geom.y1 + (geom.y2 - geom.y1) * u;
}

export interface SitarStringWaveState {
  amplitude: number;
  phase: number;
  glow: number;
  pluckRatio: number;
  frequency: number;
}

export function createInitialStringWaves(count = 7): SitarStringWaveState[] {
  return Array.from({ length: count }, (_, i) => ({
    amplitude: 0,
    phase: 0,
    glow: 0,
    pluckRatio: 0.5,
    frequency: 48 - i * 3.4,
  }));
}

export function pluckStringWave(
  wave: SitarStringWaveState,
  intensity = 1,
  pluckRatio = 0.5
): SitarStringWaveState {
  const clampedIntensity = clamp(intensity, 0.25, 1.35);
  return {
    ...wave,
    amplitude: Math.min(22, Math.max(wave.amplitude * 0.45, 13.5 * clampedIntensity)),
    glow: Math.min(1, Math.max(wave.glow, 0.95 * clampedIntensity)),
    pluckRatio: clamp(pluckRatio, 0.1, 0.9),
  };
}

export function stepStringWaves(
  waves: SitarStringWaveState[],
  dt: number
): SitarStringWaveState[] {
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);
  const ampDecay = Math.exp(-3.15 * clampedDt);
  const glowDecay = Math.exp(-2.35 * clampedDt);

  return waves.map((w) => {
    const nextAmp = w.amplitude * ampDecay;
    const nextGlow = w.glow * glowDecay;
    if (nextAmp < 0.04 && nextGlow < 0.01) {
      return {
        ...w,
        amplitude: 0,
        glow: 0,
      };
    }
    return {
      ...w,
      amplitude: nextAmp,
      phase: w.phase + w.frequency * clampedDt,
      glow: nextGlow,
    };
  });
}

export function detectCrossedStrings(
  geometries: SitarStringGeometry[],
  x: number,
  prevY: number,
  currY: number
): number[] {
  if (Math.abs(currY - prevY) < 0.5) return [];
  const crossed: number[] = [];
  const minY = Math.min(prevY, currY);
  const maxY = Math.max(prevY, currY);

  for (let i = 0; i < geometries.length; i++) {
    const sy = getStringYAtX(geometries[i], x);
    if (sy >= minY && sy <= maxY) {
      crossed.push(i);
    }
  }

  if (currY < prevY) {
    crossed.reverse();
  }
  return crossed;
}

// ---------------------------------------------------------------------------
// Sacred Jharokha Swara-Chakra Player Helpers & Devotional Poetic Lyrics
// ---------------------------------------------------------------------------

export const DEVOTIONAL_LYRIC_LINES: readonly string[] = [
  "मेरी झोपड़ी के भाग आज खुल जाएंगे, राम आएंगे...",
  "राम आएंगे तो अंगना सजाऊंगी, दीप जलाके दिवाली मैं मनाऊंगी...",
  "मेरे जन्मों के सारे पाप मिट जाएंगे, राम आएंगे...",
  "राम झूलेंगे तो पालना झुलाऊंगी, मीठे-मीठे मैं भजन सुनाऊंगी...",
  "मेरी ज़िंदगी के सारे दुख मिट जाएंगे, राम आएंगे...",
] as const;

/**
 * Computes clockwise percentage (0..100) starting from 12 o'clock (-PI/2) for a circular seek gesture.
 */
export function computeCircularSeekProgress(
  centerX: number,
  centerY: number,
  pointerX: number,
  pointerY: number
): number {
  const angleRad = Math.atan2(pointerY - centerY, pointerX - centerX);
  // Shift so 12 o'clock (-PI/2) is 0 radians and progresses clockwise to 2*PI
  const clockwiseRad = (angleRad + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
  return clamp((clockwiseRad / (Math.PI * 2)) * 100, 0, 100);
}

/**
 * Computes SVG stroke-dashoffset for a circular progress arc.
 */
export function computeArcDashOffset(circumference: number, progressPercent: number): number {
  const clamped = clamp(progressPercent, 0, 100);
  return circumference * (1 - clamped / 100);
}

/**
 * Steps track progress percentage by `deltaSeconds` (e.g. -10 or +10) within `[0, 100]`.
 */
export function stepTrackProgressBySeconds(
  currentProgressPercent: number,
  deltaSeconds: number,
  durationSeconds = 228
): number {
  const safeDuration = Math.max(1, durationSeconds);
  const currentSec = (clamp(currentProgressPercent, 0, 100) / 100) * safeDuration;
  const nextSec = clamp(currentSec + deltaSeconds, 0, safeDuration);
  return (nextSec / safeDuration) * 100;
}

export function formatTimeMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function getActiveLyricIndex(
  progressPercent: number,
  lineCount = DEVOTIONAL_LYRIC_LINES.length
): number {
  if (lineCount <= 1) return 0;
  const clamped = clamp(progressPercent, 0, 99.999);
  return Math.floor((clamped / 100) * lineCount) % lineCount;
}

// ---------------------------------------------------------------------------
// The Magic of Live — Mehfil Moments Performance Catalog
// ---------------------------------------------------------------------------

export interface MehfilMoment {
  id: string;
  indexLabel: string;
  title: string;
  liveStatus: string;
  venueSubtitle: string;
  description: string;
  image: string;
  objectPosition: string;
  videoId: string;
  duration: string;
}

export const MEHFIL_MOMENTS: readonly MehfilMoment[] = [
  {
    id: "navratri-garba",
    indexLabel: "01",
    title: "Navratri Garba Night",
    liveStatus: "Navratri Garba Night • Live",
    venueSubtitle: "Festival Grounds · Traditional Dhol & Raas Ensemble",
    description:
      "Electric Navratri rhythm, resonant folk vocals, and thousands united in circling Garba celebration.",
    image: "/sonal-dhol-navratri.webp",
    objectPosition: "50% 48%",
    videoId: "RXVnBqGBi9A",
    duration: "04:18",
  },
  {
    id: "morning-santvani",
    indexLabel: "02",
    title: "Morning Santvani Sabha",
    liveStatus: "Morning Santvani Sabha • Live",
    venueSubtitle: "Temple Courtyard · Devotional Bhajan & Bhakti Rasa",
    description:
      "Serene dawn bhajans, sacred Gujarati Santvani, and soulful Krishna stutis sung from the heart.",
    image: "/sonal-traditional-red.webp",
    objectPosition: "50% 68%",
    videoId: "1CTF9uM65b8",
    duration: "03:48",
  },
  {
    id: "raga-yaman-mehfil",
    indexLabel: "03",
    title: "Raga Yaman Mehfil",
    liveStatus: "Raga Yaman Mehfil • Live",
    venueSubtitle: "Classical Baithak · Harmonium, Tabla & Acoustic Concert",
    description:
      "Intimate evening classical concert weaving Raga Yaman bandish, semi-classical thumri, and timeless grace.",
    image: "/sonal-concert-stage.webp",
    objectPosition: "46% 62%",
    videoId: "RXVnBqGBi9A",
    duration: "05:12",
  },
] as const;

// ---------------------------------------------------------------------------
// Samsung One UI 9.5 Media Player / Now Bar Symmetrical 20-Bar Equalizer
// ---------------------------------------------------------------------------

export const ONE_UI_EQ_BAR_COUNT = 20;

export interface OneUiEqBarProfile {
  index: number;
  /** Symmetrical normalized distance from center (0 = center, 1 = outer edge) */
  normDist: number;
  /** Serene symmetric resting scaleY (0.24 outer -> 0.82 center) */
  idleScale: number;
  /** Minimum travelling-wave trough scaleY while active */
  minActiveScale: number;
  /** Peak travelling-wave crest scaleY while active */
  maxActiveScale: number;
  /** Softer opacity on outer bars tapering up to luminous 1.0 center bars */
  opacity: number;
  /** Travelling-wave phase delay in seconds across the 20 bars */
  delaySec: number;
  /** Subtle organic period variation in seconds */
  durationSec: number;
  /** Whether this bar sits in the luminous champagne-gold inner glow core */
  isCoreGlow: boolean;
}

const round2Eq = (v: number) => Math.round(v * 100) / 100;

/**
 * Generates 20 deterministic, symmetric Samsung One UI 9.5 capsule equalizer bars:
 * outer bars are shorter and softer-opacity; inner bars taper up smoothly to tall,
 * luminous champagne-gold (#e2c16b / #f3dfaa) bars with warm center glow.
 */
export function getOneUiEqualizerBars(count = ONE_UI_EQ_BAR_COUNT): OneUiEqBarProfile[] {
  const safeCount = Math.max(2, Math.round(count));
  const halfSpan = (safeCount - 1) / 2;

  return Array.from({ length: safeCount }, (_, index) => {
    const normDist = Math.abs(index - halfSpan) / halfSpan; // 0 at center, 1 at outer edges
    // Smooth cosine-bell + Gaussian One UI envelope
    const bell = Math.cos(normDist * Math.PI * 0.5);
    const smoothTaper = Math.pow(Math.max(0, bell), 1.35);

    const idleScale = round2Eq(0.24 + smoothTaper * 0.54);
    const minActiveScale = round2Eq(0.18 + smoothTaper * 0.16);
    const maxActiveScale = round2Eq(0.42 + smoothTaper * 0.58);
    const opacity = round2Eq(0.38 + smoothTaper * 0.62);
    // Smooth travelling wave left-to-right with slight secondary harmonic shimmer
    const delaySec = round2Eq(index * 0.065 + (index % 2 === 0 ? 0 : 0.03));
    const durationSec = round2Eq(1.18 + (index % 3) * 0.09);

    return {
      index,
      normDist: round2Eq(normDist),
      idleScale,
      minActiveScale,
      maxActiveScale,
      opacity,
      delaySec,
      durationSec,
      isCoreGlow: normDist <= 0.42,
    };
  });
}
