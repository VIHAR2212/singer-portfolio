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

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

export interface StageChoreography {
  lotusOpacity: number;
  sitarReveal: number;
  stage: "lotus" | "transition" | "sitar";
}

export function computeStageChoreography(
  scrollY: number,
  sectionOneTop: number,
  viewportHeight: number
): StageChoreography {
  const safeVH = Math.max(320, viewportHeight);
  const safeAnchor = Math.max(safeVH * 0.72, sectionOneTop);

  const lotusFadeStart = Math.max(60, safeAnchor - safeVH * 0.65);
  const lotusFadeEnd = Math.max(lotusFadeStart + 180, safeAnchor - safeVH * 0.1);
  const lotusT = (scrollY - lotusFadeStart) / (lotusFadeEnd - lotusFadeStart);
  const lotusOpacity = 1 - smoothstep(lotusT);

  const sitarStart = Math.max(lotusFadeStart + 80, safeAnchor - safeVH * 0.44);
  const sitarEnd = Math.max(sitarStart + 220, safeAnchor + safeVH * 0.14);
  const sitarT = (scrollY - sitarStart) / (sitarEnd - sitarStart);
  const sitarReveal = smoothstep(sitarT);

  let stage: StageChoreography["stage"] = "transition";
  if (lotusOpacity > 0.85 && sitarReveal < 0.05) {
    stage = "lotus";
  } else if (sitarReveal > 0.85 && lotusOpacity < 0.05) {
    stage = "sitar";
  }

  return { lotusOpacity, sitarReveal, stage };
}

// ---------------------------------------------------------------------------
// 4-Tier Sculpted 3D Golden Padma Lotus (38 Petals + 36 Wind-Swaying Stamens)
// ZERO rotation — purely stationary angular orientation with downward wind-bend
// ---------------------------------------------------------------------------

export const LOTUS_TIER_COUNTS = [14, 10, 8, 6] as const;
export const LOTUS_TOTAL_PETALS = 38;
export const LOTUS_STAMEN_COUNT = 36;

export interface PetalSpec {
  id: number;
  tier: 0 | 1 | 2 | 3;
  theta: number;
  innerRatio: number;
  outerRatio: number;
  halfWidthRatio: number;
  leftFullness: number;
  rightFullness: number;
  tipAsymmetry: number;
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
  theta: number;
  innerRatio: number;
  outerRatio: number;
  curveBias: number;
  compliance: number;
  stiffness: number;
  damping: number;
  bendX: number;
  velX: number;
  bendY: number;
  velY: number;
}

export interface LotusWindState {
  rotation: 0;
  petals: PetalSpec[];
  stamens: StamenSpec[];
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

/**
 * Projects a downward screen-space wind/drag force `(0, +windForceY)` into a petal's local frame.
 * Petal grows radially outward along local `-Y`.
 * Local `+X = (cos θ, sin θ)` and local `+Y = (-sin θ, cos θ)`.
 * Therefore `fx = windForceY * sin(theta)`, `fy = windForceY * cos(theta)`.
 */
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

export function createInitialLotusWindState(seed = 202604): LotusWindState {
  const rand = createSeededRandom(seed);

  const tierConfigs: ReadonlyArray<{
    tier: 0 | 1 | 2 | 3;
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
      innerRatio: 0.38,
      outerRatio: 1.04,
      halfWidthRatio: 0.205,
      compliance: 1.0,
      stiffness: 38,
      damping: 5.4,
      maxBendPx: 44,
    },
    {
      tier: 1,
      count: LOTUS_TIER_COUNTS[1],
      angleOffset: 0,
      innerRatio: 0.29,
      outerRatio: 0.84,
      halfWidthRatio: 0.21,
      compliance: 0.72,
      stiffness: 52,
      damping: 6.4,
      maxBendPx: 32,
    },
    {
      tier: 2,
      count: LOTUS_TIER_COUNTS[2],
      angleOffset: Math.PI / 8,
      innerRatio: 0.21,
      outerRatio: 0.64,
      halfWidthRatio: 0.195,
      compliance: 0.48,
      stiffness: 68,
      damping: 7.4,
      maxBendPx: 22,
    },
    {
      tier: 3,
      count: LOTUS_TIER_COUNTS[3],
      angleOffset: Math.PI / 6,
      innerRatio: 0.16,
      outerRatio: 0.46,
      halfWidthRatio: 0.165,
      compliance: 0.28,
      stiffness: 88,
      damping: 8.6,
      maxBendPx: 14,
    },
  ];

  const petals: PetalSpec[] = [];
  let petalId = 0;

  for (const cfg of tierConfigs) {
    const step = (Math.PI * 2) / cfg.count;
    for (let i = 0; i < cfg.count; i++) {
      const angleJitter = (rand() - 0.5) * 0.045;
      const lengthJitter = 1 + (rand() - 0.5) * 0.065;
      const widthJitter = 1 + (rand() - 0.5) * 0.075;
      const springJitter = 1 + (rand() - 0.5) * 0.14;

      petals.push({
        id: petalId++,
        tier: cfg.tier,
        theta: cfg.angleOffset + i * step + angleJitter,
        innerRatio: cfg.innerRatio,
        outerRatio: cfg.outerRatio * lengthJitter,
        halfWidthRatio: cfg.halfWidthRatio * widthJitter,
        leftFullness: 0.94 + rand() * 0.12,
        rightFullness: 0.94 + rand() * 0.12,
        tipAsymmetry: (rand() - 0.5) * 0.06,
        shadeBias: (rand() - 0.5) * 0.14,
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

  const stamens: StamenSpec[] = [];
  const stamenStep = (Math.PI * 2) / LOTUS_STAMEN_COUNT;
  for (let i = 0; i < LOTUS_STAMEN_COUNT; i++) {
    const isOuterRow = i % 2 === 0;
    stamens.push({
      id: i,
      theta: i * stamenStep + (rand() - 0.5) * 0.03,
      innerRatio: 0.145,
      outerRatio: (isOuterRow ? 0.285 : 0.248) * (0.95 + rand() * 0.1),
      curveBias: (isOuterRow ? 1 : -1) * (0.012 + rand() * 0.008),
      compliance: 0.52 + rand() * 0.16,
      stiffness: 62 + rand() * 14,
      damping: 6.2 + rand() * 1.0,
      bendX: 0,
      velX: 0,
      bendY: 0,
      velY: 0,
    });
  }

  return {
    rotation: 0,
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
  const windForceY = (clampedVel / 1000) * 1550 * directionalScale;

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
    rotation: 0,
    petals: nextPetals,
    stamens: nextStamens,
  };
}

// ---------------------------------------------------------------------------
// Golden Glitter Trace Particle System (Dust Grains + 4-Point Star Glints)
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
  rand: () => number = Math.random
): GlitterParticle {
  const isStar = rand() < 0.36;
  return {
    x,
    y,
    vx: tipVx * 0.14 + (rand() - 0.5) * 26,
    vy: Math.max(18, tipVy * 0.12 + 28 + rand() * 34),
    age: 0,
    maxLife: isStar ? 0.85 + rand() * 0.45 : 0.65 + rand() * 0.45,
    size: isStar ? 2.8 + rand() * 2.4 : 1.1 + rand() * 1.4,
    kind: isStar ? "star" : "dust",
    twinklePhase: rand() * Math.PI * 2,
    twinkleSpeed: 7 + rand() * 8,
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

    const swayAccel = Math.sin(p.swayPhase + age * 4.5) * 14;
    const vx = p.vx * Math.exp(-2.1 * clampedDt) + swayAccel * clampedDt;
    const vy = p.vy * Math.exp(-0.9 * clampedDt) + 22 * clampedDt;

    const x = p.x + vx * clampedDt;
    const y = p.y + vy * clampedDt;

    const trail =
      p.trail.length >= maxTrailLength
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
