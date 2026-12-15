"use client";

import React, { useEffect, useRef } from "react";
import {
  type RagaNote,
  type SitarStringGeometry,
  type PetalSpec,
  type StamenSpec,
  type GlitterParticle,
  type IdleMotionSample,
  clamp,
  smoothstep,
  computeCanvasDpr,
  getGlitterParticleBudget,
  computeLotusCenterY,
  computeStageChoreography,
  computePetalIdleMotion,
  createInitialLotusWindState,
  stepLotusWindBend,
  localPetalToScreen,
  createGlitterParticle,
  stepGlitterParticles,
  computeSitarStringGeometries,
  createInitialStringWaves,
  pluckStringWave,
  stepStringWaves,
  detectCrossedStrings,
  getKotoNoteForStep,
  getKotoNoteForStringIndex,
} from "@/lib/stage-choreography";
import { sitarAudio } from "@/lib/sitar-audio";

export interface ScrollChoreographyCanvasProps {
  sectionOneId?: string;
  onNotePlucked?: (note: RagaNote, source: "scroll" | "hover" | "welcome") => void;
  externalPluckRef?: React.MutableRefObject<((stringIndex: number, intensity?: number) => void) | null>;
}

/**
 * Evaluates a point and perpendicular unit normal along a petal's flexing cantilever spine.
 * Combines scroll-driven aerodynamic wind-bend, gentle idle breathing/breeze sway,
 * and subtle botanical acuminate tip recurve near u > 0.62.
 */
function sampleBentSpine(
  innerR: number,
  len: number,
  bendX: number,
  bendY: number,
  tipRecurvePx: number,
  u: number
) {
  const b = u * u;
  const recurve = u > 0.62 ? Math.pow((u - 0.62) / 0.38, 2.15) * tipRecurvePx : 0;
  const x = bendX * b + recurve;
  const y = -(innerR + len * u) + bendY * b;

  const dRecurve = u > 0.62 ? (2.15 / 0.38) * Math.pow((u - 0.62) / 0.38, 1.15) * tipRecurvePx : 0;
  const dx = 2 * u * bendX + dRecurve;
  const dy = -len + 2 * u * bendY;
  const dLen = Math.hypot(dx, dy) || 1;
  const nx = -dy / dLen;
  const ny = dx / dLen;

  return { x, y, nx, ny };
}

/**
 * Fuller botanical Padma spoon-cupped petal width envelope (0..1) along normalized axis u:
 * - Narrow sculpted claw base (u = 0)
 * - Lush rounded spoon-cupped belly peaking around u = 0.44..0.54
 * - Authentic Indian ogee shoulder curving cleanly into a delicate acuminate tip (u = 1)
 */
function petalWidthProfile(u: number): number {
  if (u <= 0) return 0.26;
  if (u >= 1) return 0;
  if (u < 0.44) {
    const t = u / 0.44;
    return 0.26 + 0.74 * Math.pow(Math.sin(t * Math.PI * 0.5), 0.78);
  }
  const t = (u - 0.44) / 0.56;
  const shoulder = Math.pow(Math.cos(t * Math.PI * 0.5), 1.04);
  const acuminateTip = 1 - 0.22 * Math.pow(t, 1.85) * Math.sin(t * Math.PI);
  return Math.max(0, shoulder * acuminateTip);
}

// Reusable scratch array so we do zero per-petal GC allocations
const SPINE_SAMPLES = 6;
const SPINE_BUF = Array.from({ length: SPINE_SAMPLES + 1 }, () => ({
  x: 0,
  y: 0,
  nx: 0,
  ny: 0,
  wL: 0,
  wR: 0,
}));

const DESKTOP_TIER_INNER = [0.39, 0.32, 0.25, 0.2, 0.16] as const;
const DESKTOP_TIER_OUTER = [1.06, 0.9, 0.74, 0.58, 0.43] as const;
const DESKTOP_TIER_HALF_W = [0.228, 0.224, 0.212, 0.192, 0.166] as const;

const MOBILE_TIER_INNER = [0.37, 0.29, 0.22, 0.16] as const;
const MOBILE_TIER_OUTER = [1.05, 0.85, 0.65, 0.46] as const;
const MOBILE_TIER_HALF_W = [0.25, 0.238, 0.215, 0.184] as const;

const TIER_GRADIENT_STOPS: ReadonlyArray<readonly [string, string, string, string, string, string]> = [
  ["#050301", "#140c05", "#311f0e", "#6a491d", "#b08435", "#e3c169"],
  ["#070402", "#1a1007", "#3f2912", "#805b24", "#c59743", "#ecd07f"],
  ["#090502", "#221509", "#4f3417", "#976d2d", "#d7aa52", "#f4da90"],
  ["#0c0703", "#2b1a0b", "#5d3d1b", "#ab7e36", "#e2b860", "#fae4a4"],
  ["#100904", "#35210e", "#6b4820", "#be9040", "#eec974", "#fff2c2"],
];

interface CachedLotusBrushes {
  longitudinal: CanvasGradient[];
  cupLeftLit: CanvasGradient[];
  cupRightLit: CanvasGradient[];
  outerShadow: CanvasGradient;
  tierShadows: CanvasGradient[];
  tierShadowRadii: number[];
}

/**
 * Pre-allocates all metallic bronze-to-gold gradients, 3D cupped cross-lighting gradients,
 * and inter-tier ambient-occlusion radial gradients ONCE per resize — eliminating per-frame
 * gradient allocations for buttery-smooth 60fps rendering on 4GB RAM smartphones and desktops.
 */
function buildCachedLotusBrushes(
  ctx: CanvasRenderingContext2D,
  baseRadius: number,
  isMobile: boolean
): CachedLotusBrushes {
  const longitudinal: CanvasGradient[] = [];
  const cupLeftLit: CanvasGradient[] = [];
  const cupRightLit: CanvasGradient[] = [];
  const tierCount = isMobile ? 4 : 5;
  const innerArr = isMobile ? MOBILE_TIER_INNER : DESKTOP_TIER_INNER;
  const outerArr = isMobile ? MOBILE_TIER_OUTER : DESKTOP_TIER_OUTER;
  const halfWArr = isMobile ? MOBILE_TIER_HALF_W : DESKTOP_TIER_HALF_W;

  for (let tier = 0; tier < tierCount; tier++) {
    const innerR = baseRadius * innerArr[tier];
    const outerR = baseRadius * outerArr[tier];
    const halfW = baseRadius * halfWArr[tier] * 1.06;
    const stopIdx = isMobile ? Math.min(4, Math.round((tier / 3) * 4)) : tier;
    const stops = TIER_GRADIENT_STOPS[stopIdx];

    const baseGrad = ctx.createLinearGradient(0, -innerR, 0, -outerR);
    baseGrad.addColorStop(0, stops[0]);
    baseGrad.addColorStop(0.14, stops[1]);
    baseGrad.addColorStop(0.32, stops[2]);
    baseGrad.addColorStop(0.58, stops[3]);
    baseGrad.addColorStop(0.84, stops[4]);
    baseGrad.addColorStop(1, stops[5]);
    longitudinal.push(baseGrad);

    const ridgeAlpha = clamp(0.35 + tier * 0.04, 0.34, 0.52);

    const gLeft = ctx.createLinearGradient(-halfW, 0, halfW, 0);
    gLeft.addColorStop(0, "rgba(255, 245, 206, 0.36)");
    gLeft.addColorStop(0.15, "rgba(8, 5, 2, 0.58)");
    gLeft.addColorStop(0.3, "rgba(182, 136, 56, 0.16)");
    gLeft.addColorStop(0.42, `rgba(255, 245, 208, ${ridgeAlpha})`);
    gLeft.addColorStop(0.6, "rgba(164, 120, 48, 0.14)");
    gLeft.addColorStop(0.86, "rgba(7, 4, 2, 0.62)");
    gLeft.addColorStop(1, "rgba(255, 245, 206, 0.10)");
    cupLeftLit.push(gLeft);

    const gRight = ctx.createLinearGradient(-halfW, 0, halfW, 0);
    gRight.addColorStop(0, "rgba(255, 245, 206, 0.10)");
    gRight.addColorStop(0.14, "rgba(7, 4, 2, 0.62)");
    gRight.addColorStop(0.4, "rgba(164, 120, 48, 0.14)");
    gRight.addColorStop(0.58, `rgba(255, 245, 208, ${ridgeAlpha})`);
    gRight.addColorStop(0.7, "rgba(182, 136, 56, 0.16)");
    gRight.addColorStop(0.85, "rgba(8, 5, 2, 0.58)");
    gRight.addColorStop(1, "rgba(255, 245, 206, 0.36)");
    cupRightLit.push(gRight);
  }

  const makeAO = (r: number, strength: number) => {
    const ao = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
    ao.addColorStop(0, `rgba(4, 2, 1, ${strength})`);
    ao.addColorStop(0.6, `rgba(7, 4, 2, ${strength * 0.74})`);
    ao.addColorStop(1, "rgba(7, 4, 2, 0)");
    return ao;
  };

  const outerShadow = makeAO(baseRadius * 1.14, 0.56);
  const tierShadowRadii = isMobile
    ? [baseRadius * 0.9, baseRadius * 0.7, baseRadius * 0.5, baseRadius * 0.32]
    : [
        baseRadius * 0.94,
        baseRadius * 0.78,
        baseRadius * 0.62,
        baseRadius * 0.46,
        baseRadius * 0.3,
      ];
  const tierShadowStrengths = isMobile
    ? [0.62, 0.7, 0.76, 0.82]
    : [0.62, 0.68, 0.74, 0.78, 0.84];
  const tierShadows = tierShadowRadii.map((r, idx) => makeAO(r, tierShadowStrengths[idx]));

  return {
    longitudinal,
    cupLeftLit,
    cupRightLit,
    outerShadow,
    tierShadows,
    tierShadowRadii,
  };
}

/**
 * Renders one sculpted 3D metallic gold botanical lotus petal with ZERO per-frame gradient
 * allocations, ZERO `ctx.clip()`, and ZERO `shadowBlur`:
 * - Sculpted underside ambient-occlusion cast shadow
 * - 5-tier burnished bronze-to-gold gradient with deep basal root shadow pocket
 * - 3D cupped cross-lighting gradient (deep side troughs + luminous brushed-gold dorsal ridge)
 * - Traveling metallic gold sheen modulating double-beveled rim catchlights & dorsal midrib gleam
 * - Dynamically deforming curved longitudinal botanical veins
 * - Gleaming gold apex pearl catchlight
 */
function drawSculpted3DPetal(
  ctx: CanvasRenderingContext2D,
  petal: PetalSpec,
  baseRadius: number,
  idle: IdleMotionSample,
  brushes: CachedLotusBrushes,
  isMobile: boolean
): { tipLocalX: number; tipLocalY: number } {
  const innerR = baseRadius * petal.innerRatio;
  const baseOuterR = baseRadius * petal.outerRatio;
  const len = (baseOuterR - innerR) * idle.bloomLengthScale;
  const halfW = baseRadius * petal.halfWidthRatio * (1 + idle.bloomWave * 0.024);
  const tipRecurvePx = halfW * petal.tipRecurve;

  const totalBendX = petal.bendX + idle.idleBendX;
  const totalBendY = petal.bendY + idle.idleBendY;

  for (let i = 0; i <= SPINE_SAMPLES; i++) {
    const u = i / SPINE_SAMPLES;
    const sp = sampleBentSpine(innerR, len, totalBendX, totalBendY, tipRecurvePx, u);
    const prof = petalWidthProfile(u);
    const slot = SPINE_BUF[i];
    slot.x = sp.x;
    slot.y = sp.y;
    slot.nx = sp.nx;
    slot.ny = sp.ny;
    slot.wL = halfW * prof * petal.leftFullness;
    slot.wR = halfW * prof * petal.rightFullness;
  }

  const tip = SPINE_BUF[SPINE_SAMPLES];

  const tracePetalOutline = (offsetX = 0, offsetY = 0, widthScale = 1, insetStart = 0) => {
    ctx.beginPath();
    const p0 = SPINE_BUF[insetStart];
    ctx.moveTo(
      p0.x - p0.nx * p0.wL * widthScale + offsetX,
      p0.y - p0.ny * p0.wL * widthScale + offsetY
    );
    for (let i = insetStart + 1; i <= SPINE_SAMPLES; i++) {
      const p = SPINE_BUF[i];
      ctx.lineTo(
        p.x - p.nx * p.wL * widthScale + offsetX,
        p.y - p.ny * p.wL * widthScale + offsetY
      );
    }
    for (let i = SPINE_SAMPLES - 1; i >= insetStart; i--) {
      const p = SPINE_BUF[i];
      ctx.lineTo(
        p.x + p.nx * p.wR * widthScale + offsetX,
        p.y + p.ny * p.wR * widthScale + offsetY
      );
    }
    ctx.closePath();
  };

  const localLightAngle = -2.35 - petal.theta;
  const lightSide = Math.cos(localLightAngle);
  const sheenBoost = (idle.sheenWave + 1) * 0.5;
  const brushIdx = Math.min(petal.tier, brushes.longitudinal.length - 1);

  // 1. Sculpted underside ambient-occlusion cast shadow (skipped on mobile to save GPU fill-rate)
  if (!isMobile) {
    const shOffX = Math.sin(petal.theta) * 3.8 + totalBendX * 0.11;
    const shOffY = Math.cos(petal.theta) * 3.8 + 2.6;
    tracePetalOutline(shOffX, shOffY, 1.045);
    ctx.fillStyle = "rgba(4, 2, 1, 0.64)";
    ctx.fill();
  }

  // 2. Longitudinal metallic gold + basal root shadow pocket (cached per-tier brush)
  tracePetalOutline(0, 0, 1);
  ctx.fillStyle = brushes.longitudinal[brushIdx];
  ctx.fill();

  // 3. 3D Cupped Cross-Lighting (cached per-tier left/right studio light brush, same active path)
  ctx.fillStyle = lightSide < 0 ? brushes.cupLeftLit[brushIdx] : brushes.cupRightLit[brushIdx];
  ctx.fill();

  // 4. Traveling metallic gold sheen wash (subtle warm specular shimmer gliding across tiers)
  if (sheenBoost > 0.35) {
    ctx.fillStyle = `rgba(255, 240, 188, ${(sheenBoost - 0.35) * 0.16})`;
    ctx.fill();
  }

  // 5. Outer Crisp Antique-Gold Bevel Rim
  ctx.strokeStyle =
    petal.tier >= 3
      ? `rgba(250, 228, 162, ${0.84 + sheenBoost * 0.12})`
      : `rgba(226, 193, 107, ${0.74 + sheenBoost * 0.12})`;
  ctx.lineWidth = petal.tier >= 3 ? 1.15 : 1.0;
  ctx.lineJoin = "round";
  ctx.stroke();

  // 6. Inner Double-Bevel Specular Groove Rim (desktop only for 60fps mobile path budget)
  if (!isMobile) {
    tracePetalOutline(0, 0, 0.9, 1);
    ctx.strokeStyle = `rgba(255, 242, 196, ${0.2 + sheenBoost * 0.16})`;
    ctx.lineWidth = 0.65;
    ctx.stroke();
  }

  // 7. Batched fine curved longitudinal botanical veins deforming dynamically with bent geometry
  const sideFracs = petal.tier <= 1 ? [-0.62, -0.35, 0.35, 0.62] : [-0.45, 0.45];
  ctx.beginPath();
  for (let f = 0; f < sideFracs.length; f++) {
    const frac = sideFracs[f];
    const startIdx = Math.abs(frac) > 0.5 ? 2 : 1;
    const endIdx = Math.abs(frac) > 0.5 ? SPINE_SAMPLES - 1 : SPINE_SAMPLES;
    for (let i = startIdx; i <= endIdx; i++) {
      const sp = SPINE_BUF[i];
      const w = frac < 0 ? sp.wL : sp.wR;
      const vx = sp.x + sp.nx * (w * frac);
      const vy = sp.y + sp.ny * (w * frac);
      if (i === startIdx) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
  }
  ctx.strokeStyle = `rgba(245, 219, 148, ${0.24 + sheenBoost * 0.08})`;
  ctx.lineWidth = 0.58;
  ctx.stroke();

  // Central sculpted midrib vein (dark recessed groove + gleaming dorsal spine)
  ctx.beginPath();
  for (let i = 1; i <= SPINE_SAMPLES; i++) {
    const sp = SPINE_BUF[i];
    if (i === 1) ctx.moveTo(sp.x, sp.y);
    else ctx.lineTo(sp.x, sp.y);
  }
  ctx.strokeStyle = "rgba(34, 21, 7, 0.46)";
  ctx.lineWidth = 1.55;
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 244, 206, ${0.52 + sheenBoost * 0.2})`;
  ctx.lineWidth = 0.78;
  ctx.stroke();

  // 8. Bright Specular Rim Catchlight along the studio-lit cupped edge + gleaming gold apex bead
  ctx.beginPath();
  const litSign = lightSide < 0 ? -1 : 1;
  for (let i = 1; i <= SPINE_SAMPLES; i++) {
    const p = SPINE_BUF[i];
    const w = litSign < 0 ? p.wL : p.wR;
    const ex = p.x + p.nx * w * litSign;
    const ey = p.y + p.ny * w * litSign;
    if (i === 1) ctx.moveTo(ex, ey);
    else ctx.lineTo(ex, ey);
  }
  ctx.strokeStyle = `rgba(255, 250, 228, ${0.56 + sheenBoost * 0.28})`;
  ctx.lineWidth = 0.95;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(tip.x, tip.y, petal.tier === 0 ? 1.6 : 1.3, 0, Math.PI * 2);
  ctx.fillStyle = "#fff7dc";
  ctx.fill();

  return { tipLocalX: tip.x, tipLocalY: tip.y };
}

/**
 * Renders 60 fine S-curved golden stamen filaments in two staggered rings (30 outer + 30 inner)
 * using batched canvas paths (only 6 draw calls total!), swaying with idle breeze & scroll wind.
 */
function drawSCurvedStamens(
  ctx: CanvasRenderingContext2D,
  stamens: StamenSpec[],
  baseRadius: number,
  timeSec: number,
  prefersReducedMotion: boolean
) {
  const bloomLift = prefersReducedMotion ? 0 : Math.sin(timeSec * 1.4) * 0.015;

  for (let ring = 0; ring <= 1; ring++) {
    ctx.beginPath();
    const tipsX: number[] = [];
    const tipsY: number[] = [];

    for (let i = 0; i < stamens.length; i++) {
      const s = stamens[i];
      if (s.ring !== ring) continue;

      const cosT = Math.cos(s.theta);
      const sinT = Math.sin(s.theta);
      const idleWave = prefersReducedMotion ? 0 : Math.sin(timeSec * 1.65 + s.theta * 2.0);
      const idleCos = prefersReducedMotion ? 0 : Math.cos(timeSec * 1.65 + s.theta * 2.0);

      const r0 = baseRadius * s.innerRatio;
      const r1 = baseRadius * s.outerRatio * (1 + bloomLift);
      const len = r1 - r0;
      const sAmp = baseRadius * s.sCurveAmp * s.sCurveSign;

      const bendX = s.bendX + idleWave * (ring === 0 ? 2.4 : 1.6);
      const bendY = s.bendY + idleCos * 1.0;

      const x0 = r0 * sinT;
      const y0 = -r0 * cosT;

      const lcp1x = sAmp + bendX * 0.18;
      const lcp1y = -(r0 + len * 0.34) + bendY * 0.18;
      const lcp2x = -sAmp * 0.82 + bendX * 0.65;
      const lcp2y = -(r0 + len * 0.72) + bendY * 0.62;
      const ltx = sAmp * 0.25 + bendX;
      const lty = -r1 + bendY;

      const cp1x = lcp1x * cosT - lcp1y * sinT;
      const cp1y = lcp1x * sinT + lcp1y * cosT;
      const cp2x = lcp2x * cosT - lcp2y * sinT;
      const cp2y = lcp2x * sinT + lcp2y * cosT;
      const tx = ltx * cosT - lty * sinT;
      const ty = ltx * sinT + lty * cosT;

      ctx.moveTo(x0, y0);
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, tx, ty);
      tipsX.push(tx);
      tipsY.push(ty);
    }

    ctx.strokeStyle = ring === 0 ? "rgba(232, 199, 115, 0.8)" : "rgba(246, 222, 152, 0.88)";
    ctx.lineWidth = ring === 0 ? 0.8 : 0.68;
    ctx.stroke();

    const antherR = ring === 0 ? 1.75 : 1.45;
    ctx.beginPath();
    for (let i = 0; i < tipsX.length; i++) {
      const tx = tipsX[i];
      const ty = tipsY[i];
      ctx.moveTo(tx + antherR, ty);
      ctx.arc(tx, ty, antherR, 0, Math.PI * 2);
    }
    ctx.fillStyle = ring === 0 ? "#edd07d" : "#f7e09c";
    ctx.fill();

    const glintR = ring === 0 ? 0.7 : 0.58;
    ctx.beginPath();
    for (let i = 0; i < tipsX.length; i++) {
      const tx = tipsX[i] - 0.45;
      const ty = tipsY[i] - 0.45;
      ctx.moveTo(tx + glintR, ty);
      ctx.arc(tx, ty, glintR, 0, Math.PI * 2);
    }
    ctx.fillStyle = "#fff9e4";
    ctx.fill();
  }
}

/**
 * Pre-bakes the sculpted 3D domed Karnika seed receptacle with 19 recessed sockets
 * (1 center + 6 inner + 12 outer) holding 3D golden seeds onto a HiDPI offscreen canvas.
 */
function bake3DKarnika(baseRadius: number, dpr: number): { canvas: HTMLCanvasElement; cssSize: number } {
  const rPod = baseRadius * 0.152;
  const cssSize = Math.ceil(rPod * 3.1);
  const pixelSize = Math.max(64, Math.round(cssSize * dpr));
  const half = cssSize / 2;

  const off = document.createElement("canvas");
  off.width = pixelSize;
  off.height = pixelSize;
  const ctx = off.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.translate(half, half);

  const aoR = rPod * 1.4;
  const ao = ctx.createRadialGradient(0, 0, aoR * 0.2, 0, 0, aoR);
  ao.addColorStop(0, "rgba(4, 2, 1, 0.88)");
  ao.addColorStop(0.6, "rgba(7, 4, 2, 0.65)");
  ao.addColorStop(1, "rgba(7, 4, 2, 0)");
  ctx.fillStyle = ao;
  ctx.beginPath();
  ctx.arc(0, 0, aoR, 0, Math.PI * 2);
  ctx.fill();

  const domeGrad = ctx.createRadialGradient(-rPod * 0.3, -rPod * 0.3, rPod * 0.06, 0, 0, rPod);
  domeGrad.addColorStop(0, "#fff4cb");
  domeGrad.addColorStop(0.28, "#e6c36c");
  domeGrad.addColorStop(0.64, "#9b6f28");
  domeGrad.addColorStop(0.88, "#4c3211");
  domeGrad.addColorStop(1, "#201407");

  ctx.beginPath();
  ctx.arc(0, 0, rPod, 0, Math.PI * 2);
  ctx.fillStyle = domeGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, rPod, 0, Math.PI * 2);
  ctx.strokeStyle = "#f9e3a4";
  ctx.lineWidth = 1.45;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, rPod * 0.87, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(38, 22, 6, 0.72)";
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, rPod * 0.83, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255, 243, 202, 0.52)";
  ctx.lineWidth = 0.65;
  ctx.stroke();

  const drawRecessedSeedSocket = (sx: number, sy: number, cavityR: number) => {
    const pitGrad = ctx.createRadialGradient(
      sx + cavityR * 0.28,
      sy + cavityR * 0.28,
      cavityR * 0.08,
      sx,
      sy,
      cavityR
    );
    pitGrad.addColorStop(0, "#3b250c");
    pitGrad.addColorStop(0.65, "#170e04");
    pitGrad.addColorStop(1, "#090502");

    ctx.beginPath();
    ctx.arc(sx, sy, cavityR, 0, Math.PI * 2);
    ctx.fillStyle = pitGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sx, sy, cavityR, -0.25, Math.PI * 0.75);
    ctx.strokeStyle = "rgba(255, 240, 192, 0.8)";
    ctx.lineWidth = 0.75;
    ctx.stroke();

    const seedR = cavityR * 0.6;
    const seedGrad = ctx.createRadialGradient(
      sx - seedR * 0.34,
      sy - seedR * 0.34,
      seedR * 0.08,
      sx,
      sy,
      seedR
    );
    seedGrad.addColorStop(0, "#fff9e0");
    seedGrad.addColorStop(0.45, "#e4bc60");
    seedGrad.addColorStop(0.82, "#9a6d24");
    seedGrad.addColorStop(1, "#482e0d");

    ctx.beginPath();
    ctx.arc(sx + cavityR * 0.05, sy + cavityR * 0.05, seedR, 0, Math.PI * 2);
    ctx.fillStyle = seedGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sx - seedR * 0.22, sy - seedR * 0.22, Math.max(0.55, seedR * 0.24), 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 252, 236, 0.9)";
    ctx.fill();
  };

  // Exactly 19 recessed sockets: 1 center + 6 inner ring + 12 outer ring
  const baseCavityR = Math.max(2.6, rPod * 0.125);
  drawRecessedSeedSocket(0, 0, baseCavityR * 1.12);

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    drawRecessedSeedSocket(Math.cos(a) * rPod * 0.36, Math.sin(a) * rPod * 0.36, baseCavityR * 0.96);
  }

  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12 + Math.PI / 12;
    drawRecessedSeedSocket(Math.cos(a) * rPod * 0.67, Math.sin(a) * rPod * 0.67, baseCavityR * 0.82);
  }

  return { canvas: off, cssSize };
}

function drawGlitterParticles(
  ctx: CanvasRenderingContext2D,
  particles: GlitterParticle[],
  globalAlpha: number
) {
  if (particles.length === 0 || globalAlpha <= 0.01) return;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";

  for (const p of particles) {
    const lifeT = clamp(p.age / p.maxLife, 0, 1);
    const fadeIn = smoothstep(clamp(lifeT / 0.16, 0, 1));
    const fadeOut = 1 - smoothstep(clamp((lifeT - 0.24) / 0.76, 0, 1));
    const twinkle = 0.6 + 0.4 * Math.sin(p.twinklePhase + p.age * p.twinkleSpeed);
    const ambientScale = p.ambient ? 0.72 : 1.0;
    const alpha = fadeIn * fadeOut * twinkle * globalAlpha * ambientScale;
    if (alpha <= 0.01) continue;

    if (p.trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let i = 1; i < p.trail.length; i++) {
        ctx.lineTo(p.trail[i].x, p.trail[i].y);
      }
      ctx.strokeStyle =
        p.hueShift > 0.5
          ? `rgba(246, 222, 152, ${alpha * (p.ambient ? 0.3 : 0.48)})`
          : `rgba(226, 193, 107, ${alpha * (p.ambient ? 0.26 : 0.44)})`;
      ctx.lineWidth = Math.max(0.45, p.size * 0.38);
      ctx.lineCap = "round";
      ctx.stroke();
    }

    if (p.kind === "star") {
      const r = p.size * (0.85 + 0.35 * twinkle);
      const inner = r * 0.24;

      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 1.65, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(226, 193, 107, ${alpha * 0.24})`;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x + inner, p.y - inner);
      ctx.lineTo(p.x + r, p.y);
      ctx.lineTo(p.x + inner, p.y + inner);
      ctx.lineTo(p.x, p.y + r);
      ctx.lineTo(p.x - inner, p.y + inner);
      ctx.lineTo(p.x - r, p.y);
      ctx.lineTo(p.x - inner, p.y - inner);
      ctx.closePath();
      ctx.fillStyle = `rgba(255, 249, 226, ${Math.min(1, alpha * 1.15)})`;
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fillStyle =
        p.hueShift > 0.45
          ? `rgba(255, 240, 196, ${alpha * 0.94})`
          : `rgba(226, 193, 107, ${alpha * 0.88})`;
      ctx.fill();
    }
  }

  ctx.restore();
}

export default function ScrollChoreographyCanvas({
  sectionOneId = "artiste",
  onNotePlucked,
  externalPluckRef,
}: ScrollChoreographyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onNotePluckedRef = useRef(onNotePlucked);
  onNotePluckedRef.current = onNotePlucked;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = 1;
    let baseRadius = 260;
    let sectionOneTop = height * 0.92;
    let bakedKarnika: { canvas: HTMLCanvasElement; cssSize: number } | null = null;
    let lotusBrushes: CachedLotusBrushes | null = null;
    let cachedVigGrad: CanvasGradient | null = null;

    let lotusState = createInitialLotusWindState(202605, width < 768);
    let glitterParticles: GlitterParticle[] = [];
    let stringGeoms: SitarStringGeometry[] = computeSitarStringGeometries(width, height, 7);
    let stringWaves = createInitialStringWaves(7);

    let smoothScrollY = window.scrollY;
    let lastScrollY = window.scrollY;
    let currentSitarReveal = 0;
    let smoothedScrollVel = 0;
    let scrollNoteAccumulator = 0;
    let ragaStepIndex = 0;
    let lastScrollPluckTime = 0;

    let ambientEmitAccum = 0.25;
    let ambientPetalCursor = 0;

    let prevMouseY: number | null = null;
    const lastHoverPluckMs = new Array<number>(7).fill(0);

    let animationId = 0;
    let idleTimerId: ReturnType<typeof setTimeout> | null = null;
    const startTimeMs = performance.now();
    let lastFrameTime = startTimeMs;
    let smoothedDrawCostMs = 8;
    let isTabVisible = !document.hidden;
    let idleFrames = 0;

    const wakeLoop = () => {
      idleFrames = 0;
      if (idleTimerId !== null) {
        clearTimeout(idleTimerId);
        idleTimerId = null;
      }
      if (isTabVisible && !animationId) {
        lastFrameTime = performance.now();
        animationId = requestAnimationFrame(render);
      }
    };

    const measureSectionOne = () => {
      const el = document.getElementById(sectionOneId);
      if (el) {
        const rect = el.getBoundingClientRect();
        sectionOneTop = Math.max(height * 0.72, rect.top + window.scrollY);
      } else {
        sectionOneTop = height * 0.92;
      }
    };

    const resize = (shouldWake = true) => {
      width = window.innerWidth;
      height = window.innerHeight;
      const isMobile = width < 768;
      dpr = computeCanvasDpr(window.devicePixelRatio || 1, width);

      if (lotusState.isMobile !== isMobile) {
        lotusState = createInitialLotusWindState(202605, isMobile);
        glitterParticles = [];
      }

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      baseRadius = Math.min(width, height) * (isMobile ? 0.43 : 0.39);
      lotusBrushes = buildCachedLotusBrushes(ctx, baseRadius, isMobile);
      bakedKarnika = bake3DKarnika(baseRadius, dpr);

      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.34,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78
      );
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, "rgba(8, 6, 4, 0.52)");
      cachedVigGrad = vig;

      stringGeoms = computeSitarStringGeometries(width, height, 7);
      canvas.dataset.dpr = dpr.toFixed(2);
      canvas.dataset.mobileMode = isMobile ? "true" : "false";
      canvas.dataset.maxGlitter = String(getGlitterParticleBudget(width));
      measureSectionOne();
      if (shouldWake) wakeLoop();
    };

    resize(false);

    if (externalPluckRef) {
      externalPluckRef.current = (stringIndex: number, intensity = 1) => {
        const idx = clamp(Math.round(stringIndex), 0, 6);
        stringWaves[idx] = pluckStringWave(stringWaves[idx], intensity, 0.48);
        wakeLoop();
      };
    }

    const handleScrollWake = () => {
      wakeLoop();
    };
    window.addEventListener("scroll", handleScrollWake, { passive: true });

    let resizeTimer: ReturnType<typeof setTimeout>;
    const handleResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 120);
    };
    window.addEventListener("resize", handleResize, { passive: true });

    const settleTimer = setTimeout(() => {
      measureSectionOne();
      wakeLoop();
    }, 700);
    window.addEventListener("load", measureSectionOne, { passive: true });

    const handleMouseMove = (e: MouseEvent) => {
      const currY = e.clientY;
      const currX = e.clientX;
      if (prevMouseY === null) {
        prevMouseY = currY;
        return;
      }

      if (currentSitarReveal > 0.45) {
        const crossed = detectCrossedStrings(stringGeoms, currX, prevMouseY, currY);
        const now = performance.now();

        for (const strIdx of crossed) {
          if (now - lastHoverPluckMs[strIdx] >= 145) {
            lastHoverPluckMs[strIdx] = now;
            const speedIntensity = clamp(Math.abs(currY - prevMouseY) / 26, 0.62, 1.25);
            const pluckRatio = clamp(currX / Math.max(1, width), 0.12, 0.88);
            stringWaves[strIdx] = pluckStringWave(
              stringWaves[strIdx],
              speedIntensity,
              pluckRatio
            );

            sitarAudio.resumeContextsSync();
            const kotoNote = getKotoNoteForStringIndex(strIdx);
            sitarAudio.pluck(kotoNote, speedIntensity);
            canvas.dataset.audioEngine = sitarAudio.getLastEngineUsed();
            onNotePluckedRef.current?.(kotoNote, "hover");
            wakeLoop();
          }
        }
      }

      prevMouseY = currY;
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    const handleMouseLeave = () => {
      prevMouseY = null;
    };
    document.addEventListener("mouseleave", handleMouseLeave);

    const handleVisibility = () => {
      isTabVisible = !document.hidden;
      if (!isTabVisible) {
        if (animationId) {
          cancelAnimationFrame(animationId);
          animationId = 0;
        }
        if (idleTimerId !== null) {
          clearTimeout(idleTimerId);
          idleTimerId = null;
        }
      } else {
        wakeLoop();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    const drawBackground = (lotusVisible: boolean, lotusCenterY: number, sitarAlpha: number) => {
      ctx.fillStyle = "#14110e";
      ctx.fillRect(0, 0, width, height);

      if (lotusVisible) {
        const cx = width * 0.5;
        const glowR = Math.min(width, height) * 0.66;
        const radial = ctx.createRadialGradient(cx, lotusCenterY, glowR * 0.04, cx, lotusCenterY, glowR);
        radial.addColorStop(0, "rgba(226, 193, 107, 0.15)");
        radial.addColorStop(0.42, "rgba(148, 104, 38, 0.08)");
        radial.addColorStop(0.78, "rgba(42, 28, 15, 0.04)");
        radial.addColorStop(1, "rgba(20, 17, 14, 0)");
        ctx.fillStyle = radial;
        ctx.fillRect(0, 0, width, height);
      }

      if (sitarAlpha > 0.01) {
        const stageGlow = ctx.createLinearGradient(0, height * 0.2, width, height * 0.8);
        stageGlow.addColorStop(0, `rgba(226, 193, 107, ${0.06 * sitarAlpha})`);
        stageGlow.addColorStop(0.5, `rgba(120, 86, 36, ${0.025 * sitarAlpha})`);
        stageGlow.addColorStop(1, "rgba(20, 17, 14, 0)");
        ctx.fillStyle = stageGlow;
        ctx.fillRect(0, 0, width, height);
      }

      if (cachedVigGrad) {
        ctx.fillStyle = cachedVigGrad;
        ctx.fillRect(0, 0, width, height);
      }
    };

    const drawLotusAndEmitGlitter = (
      lotusOpacity: number,
      lotusCenterY: number,
      timeSec: number,
      allowEmit: boolean,
      emitAmbientNow: boolean
    ) => {
      const cx = width * 0.5;
      const cy = lotusCenterY;
      const isMobileViewport = width < 768;
      const maxParticles = getGlitterParticleBudget(width);
      const maxTierIdx = lotusState.tierCount - 1;

      if (lotusOpacity > 0.01 && lotusBrushes) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.globalAlpha = (isMobileViewport ? 0.42 : 0.66) * lotusOpacity;

        ctx.fillStyle = lotusBrushes.outerShadow;
        ctx.beginPath();
        ctx.arc(0, 0, baseRadius * 1.14, 0, Math.PI * 2);
        ctx.fill();

        const outerTips: Array<{ x: number; y: number }> = [];

        for (let tier = 0; tier < lotusState.tierCount; tier++) {
          for (let i = 0; i < lotusState.petals.length; i++) {
            const petal = lotusState.petals[i];
            if (petal.tier !== tier) continue;

            const idle: IdleMotionSample = prefersReducedMotion
              ? {
                  bloomWave: 0,
                  breezeWave: 0,
                  bloomLengthScale: 1,
                  idleBendX: 0,
                  idleBendY: 0,
                  sheenWave: 0,
                }
              : computePetalIdleMotion(timeSec, petal.tier, petal.theta, petal.compliance, maxTierIdx);

            ctx.save();
            ctx.rotate(petal.theta);
            const { tipLocalX, tipLocalY } = drawSculpted3DPetal(
              ctx,
              petal,
              baseRadius,
              idle,
              lotusBrushes,
              isMobileViewport
            );
            ctx.restore();

            if (tier === 0) {
              const tipScreen = localPetalToScreen(cx, cy, petal.theta, tipLocalX, tipLocalY);
              outerTips.push(tipScreen);
            }

            if (
              allowEmit &&
              glitterParticles.length < maxParticles &&
              petal.tipSpeed > 7 &&
              (tier <= 2 || Math.random() < 0.5)
            ) {
              const emitProb = clamp((petal.tipSpeed - 7) / 105, 0.08, 0.56);
              if (Math.random() < emitProb) {
                const tipScreen = localPetalToScreen(cx, cy, petal.theta, tipLocalX, tipLocalY);
                const tipVelScreen = localPetalToScreen(0, 0, petal.theta, petal.velX, petal.velY);
                if (tipScreen.y > -30 && tipScreen.y < height + 20) {
                  glitterParticles.push(
                    createGlitterParticle(
                      tipScreen.x,
                      tipScreen.y,
                      tipVelScreen.x,
                      Math.max(18, tipVelScreen.y),
                      Math.random,
                      false
                    )
                  );
                }
              }
            }
          }

          if (lotusBrushes.tierShadows[tier]) {
            ctx.fillStyle = lotusBrushes.tierShadows[tier];
            ctx.beginPath();
            ctx.arc(0, 0, lotusBrushes.tierShadowRadii[tier], 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (
          allowEmit &&
          emitAmbientNow &&
          outerTips.length > 0 &&
          glitterParticles.length < Math.min(maxParticles, isMobileViewport ? 12 : 24)
        ) {
          const chosen = outerTips[ambientPetalCursor % outerTips.length];
          ambientPetalCursor = (ambientPetalCursor + 5) % outerTips.length;
          if (chosen.y > -20 && chosen.y < height + 10) {
            glitterParticles.push(
              createGlitterParticle(chosen.x, chosen.y, 0, 14, Math.random, true)
            );
          }
        }

        drawSCurvedStamens(ctx, lotusState.stamens, baseRadius, timeSec, prefersReducedMotion);

        if (bakedKarnika) {
          const half = bakedKarnika.cssSize / 2;
          ctx.drawImage(
            bakedKarnika.canvas,
            -half,
            -half,
            bakedKarnika.cssSize,
            bakedKarnika.cssSize
          );
        }

        ctx.restore();
      }

      if (glitterParticles.length > 0) {
        drawGlitterParticles(ctx, glitterParticles, 1);
      }
    };

    const drawSitarStrings = (reveal: number) => {
      if (reveal <= 0.005) return;

      ctx.save();

      const anchorAlpha = smoothstep(clamp(reveal * 2.2, 0, 1));
      if (anchorAlpha > 0.01) {
        const topY = stringGeoms[0].y1 - 24;
        const botY = stringGeoms[stringGeoms.length - 1].y1 + 24;
        const barGrad = ctx.createLinearGradient(0, topY, 0, botY);
        barGrad.addColorStop(0, "rgba(226, 193, 107, 0)");
        barGrad.addColorStop(0.15, `rgba(226, 193, 107, ${0.42 * anchorAlpha})`);
        barGrad.addColorStop(0.85, `rgba(226, 193, 107, ${0.42 * anchorAlpha})`);
        barGrad.addColorStop(1, "rgba(226, 193, 107, 0)");
        ctx.strokeStyle = barGrad;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(4, topY);
        ctx.lineTo(4, botY);
        ctx.stroke();
      }

      const segments = width < 768 ? 44 : 68;

      for (let i = 0; i < stringGeoms.length; i++) {
        const g = stringGeoms[i];
        const wave = stringWaves[i];

        const staggerOffset = i * 0.032;
        const localReveal = smoothstep(
          clamp((reveal - staggerOffset) / (1 - staggerOffset * 1.1), 0, 1)
        );
        if (localReveal <= 0.004) continue;

        const endX = g.x1 + (g.x2 - g.x1) * localReveal;
        const endY = g.y1 + (g.y2 - g.y1) * localReveal;

        const dx = endX - g.x1;
        const dy = endY - g.y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;

        const amp = wave.amplitude * localReveal;
        const glow = wave.glow * localReveal;
        const baseAlpha = (0.24 + (i / 6) * 0.14) * localReveal;

        ctx.beginPath();
        ctx.arc(4, g.y1, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(242, 214, 138, ${0.55 * localReveal + 0.4 * glow})`;
        ctx.fill();

        const traceWaveString = (ampScale: number, phaseOffset: number) => {
          ctx.beginPath();
          if (amp < 0.08) {
            ctx.moveTo(g.x1, g.y1);
            ctx.lineTo(endX, endY);
          } else {
            for (let s = 0; s <= segments; s++) {
              const u = s / segments;
              const bx = g.x1 + dx * u;
              const by = g.y1 + dy * u;
              const envelope = Math.sin(Math.PI * u);
              const harmonic1 = Math.sin(wave.phase + phaseOffset) * envelope;
              const harmonic2 =
                0.28 * Math.sin(2 * Math.PI * u) * Math.sin(wave.phase * 2.02 + phaseOffset);
              const harmonic3 =
                0.1 * Math.sin(3 * Math.PI * u) * Math.sin(wave.phase * 3.05 + phaseOffset);
              const disp = amp * ampScale * (harmonic1 + harmonic2 + harmonic3);

              const px = bx + nx * disp;
              const py = by + ny * disp;
              if (s === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
          }
        };

        if (glow > 0.02) {
          ctx.save();
          traceWaveString(1.0, 0);
          ctx.strokeStyle = `rgba(226, 193, 107, ${0.26 * glow})`;
          ctx.lineWidth = g.thickness + 8 * glow;
          ctx.lineCap = "round";
          ctx.stroke();

          traceWaveString(-0.72, 1.3);
          ctx.strokeStyle = `rgba(247, 224, 162, ${0.32 * glow})`;
          ctx.lineWidth = Math.max(0.7, g.thickness * 0.7);
          ctx.stroke();
          ctx.restore();
        }

        const wireGrad = ctx.createLinearGradient(g.x1, g.y1, endX, endY);
        wireGrad.addColorStop(0, `rgba(184, 141, 66, ${Math.min(0.95, baseAlpha + 0.45 * glow)})`);
        wireGrad.addColorStop(0.35, `rgba(226, 193, 107, ${Math.min(1, baseAlpha + 0.62 * glow)})`);
        wireGrad.addColorStop(0.7, `rgba(248, 228, 170, ${Math.min(1, baseAlpha + 0.65 * glow)})`);
        wireGrad.addColorStop(1, `rgba(176, 134, 62, ${Math.min(0.9, baseAlpha + 0.4 * glow)})`);

        traceWaveString(1.0, 0);
        ctx.strokeStyle = wireGrad;
        ctx.lineWidth = g.thickness + 0.55 * glow;
        ctx.stroke();

        if (glow > 0.12) {
          const px = g.x1 + dx * wave.pluckRatio;
          const py = g.y1 + dy * wave.pluckRatio;
          const sparkR = 14 + 18 * glow;
          const spark = ctx.createRadialGradient(px, py, 0, px, py, sparkR);
          spark.addColorStop(0, `rgba(255, 246, 214, ${0.65 * glow})`);
          spark.addColorStop(0.45, `rgba(226, 193, 107, ${0.24 * glow})`);
          spark.addColorStop(1, "rgba(226, 193, 107, 0)");
          ctx.fillStyle = spark;
          ctx.beginPath();
          ctx.arc(px, py, sparkR, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    };

    function render(now: number) {
      if (!isTabVisible) {
        animationId = 0;
        return;
      }

      const rawDt = (now - lastFrameTime) / 1000;
      const dt = Math.min(Math.max(rawDt, 0.008), 0.045);
      const timeSec = (now - startTimeMs) / 1000;

      const rawScrollY = window.scrollY;
      const scrollDelta = rawScrollY - lastScrollY;
      lastScrollY = rawScrollY;

      const scrollFollow = prefersReducedMotion ? 1 : Math.min(1, dt * 13);
      smoothScrollY += (rawScrollY - smoothScrollY) * scrollFollow;
      if (Math.abs(rawScrollY - smoothScrollY) < 0.25) {
        smoothScrollY = rawScrollY;
      }

      const instantVel = scrollDelta / dt;
      smoothedScrollVel += (instantVel - smoothedScrollVel) * Math.min(1, dt * 18);
      if (Math.abs(smoothedScrollVel) < 0.5) smoothedScrollVel = 0;

      const target = computeStageChoreography(smoothScrollY, sectionOneTop, height, baseRadius);
      const lerpFactor = prefersReducedMotion ? 1 : Math.min(1, dt * 10);
      currentSitarReveal += (target.sitarReveal - currentSitarReveal) * lerpFactor;
      if (Math.abs(currentSitarReveal - target.sitarReveal) < 0.002) {
        currentSitarReveal = target.sitarReveal;
      }

      const anyWaveActive = stringWaves.some((w) => w.amplitude > 0.04 || w.glow > 0.01);
      const isActiveMotion =
        Math.abs(scrollDelta) > 0.1 ||
        Math.abs(rawScrollY - smoothScrollY) > 0.25 ||
        Math.abs(smoothedScrollVel) > 0.5 ||
        Math.abs(currentSitarReveal - target.sitarReveal) > 0.002 ||
        anyWaveActive;

      const drawStart = performance.now();
      lastFrameTime = now;

      const lotusActive = target.lotusOpacity > 0.01;
      const sitarActive = currentSitarReveal > 0.01 || target.sitarReveal > 0.01;

      if (!prefersReducedMotion && lotusActive) {
        lotusState = stepLotusWindBend(lotusState, smoothedScrollVel, dt);
      }
      if (glitterParticles.length > 0) {
        glitterParticles = stepGlitterParticles(glitterParticles, dt, width < 768 ? 6 : 9);
      }

      if (sitarActive || anyWaveActive) {
        stringWaves = stepStringWaves(stringWaves, dt);
      }

      if (currentSitarReveal > 0.35 && Math.abs(scrollDelta) > 0.5) {
        scrollNoteAccumulator += Math.abs(scrollDelta);
        const stepThresholdPx = width < 768 ? 145 : 175;
        if (scrollNoteAccumulator >= stepThresholdPx && now - lastScrollPluckTime >= 190) {
          scrollNoteAccumulator = scrollNoteAccumulator % stepThresholdPx;
          lastScrollPluckTime = now;

          const note = getKotoNoteForStep(ragaStepIndex);
          ragaStepIndex += scrollDelta >= 0 ? 1 : -1;

          const intensity = clamp(0.8 + Math.abs(smoothedScrollVel) / 2100, 0.78, 1.24);
          const pluckPos = 0.24 + ((note.index * 0.095) % 0.56);
          stringWaves[note.stringIndex] = pluckStringWave(
            stringWaves[note.stringIndex],
            intensity,
            pluckPos
          );

          sitarAudio.resumeContextsSync();
          sitarAudio.pluck(note, intensity);
          canvas.dataset.audioEngine = sitarAudio.getLastEngineUsed();
          onNotePluckedRef.current?.(note, "scroll");
        }
      }

      let emitAmbientNow = false;
      if (lotusActive && !prefersReducedMotion) {
        ambientEmitAccum += dt;
        if (ambientEmitAccum >= (width < 768 ? 0.45 : 0.32)) {
          ambientEmitAccum = 0;
          emitAmbientNow = true;
        }
      }

      let maxBend = 0;
      if (lotusActive) {
        for (let i = 0; i < lotusState.petals.length; i++) {
          const p = lotusState.petals[i];
          const b = Math.hypot(p.bendX, p.bendY);
          if (b > maxBend) maxBend = b;
        }
      }

      const lotusCenterY = computeLotusCenterY(height, smoothScrollY);

      drawBackground(lotusActive, lotusCenterY, currentSitarReveal);
      if (lotusActive || glitterParticles.length > 0) {
        drawLotusAndEmitGlitter(
          target.lotusOpacity,
          lotusCenterY,
          timeSec,
          !prefersReducedMotion && lotusActive,
          emitAmbientNow
        );
      }
      if (currentSitarReveal > 0.01) {
        drawSitarStrings(currentSitarReveal);
      }

      const drawElapsed = performance.now() - drawStart;
      smoothedDrawCostMs = smoothedDrawCostMs * 0.8 + drawElapsed * 0.2;

      canvas.dataset.stage = target.stage;
      canvas.dataset.lotusOpacity = target.lotusOpacity.toFixed(2);
      canvas.dataset.lotusCenterY = lotusCenterY.toFixed(1);
      canvas.dataset.sitarReveal = currentSitarReveal.toFixed(2);
      canvas.dataset.lotusRotation = "0";
      canvas.dataset.tierCount = String(lotusState.tierCount);
      canvas.dataset.petalCount = String(lotusState.petals.length);
      canvas.dataset.stamenCount = String(lotusState.stamens.length);
      canvas.dataset.maxBend = maxBend.toFixed(1);
      canvas.dataset.glitterCount = String(glitterParticles.length);
      canvas.dataset.idlePhase = (timeSec * 1.4).toFixed(2);
      canvas.dataset.audioEngine = sitarAudio.getLastEngineUsed();
      canvas.dataset.drawMs = smoothedDrawCostMs.toFixed(1);

      const canSleep =
        (!lotusActive || prefersReducedMotion) &&
        !isActiveMotion &&
        maxBend < 0.06 &&
        glitterParticles.length === 0;

      if (canSleep) {
        idleFrames++;
        if (idleFrames > 6) {
          animationId = 0;
          return;
        }
      } else {
        idleFrames = 0;
      }

      // Full 60fps during active scroll, wind-bend rebound, or vibrating sitar strings;
      // Adaptive timer-backed idle breathing loop when calm & idle
      if (!isActiveMotion && maxBend < 0.15 && target.lotusVisible && !prefersReducedMotion) {
        animationId = 0;
        const idleDelayMs = Math.min(320, Math.max(40, Math.round(smoothedDrawCostMs * 2.8)));
        idleTimerId = setTimeout(() => {
          idleTimerId = null;
          if (isTabVisible && !animationId) {
            animationId = requestAnimationFrame(render);
          }
        }, idleDelayMs);
        return;
      }

      animationId = requestAnimationFrame(render);
    }

    animationId = requestAnimationFrame(render);

    return () => {
      if (animationId) cancelAnimationFrame(animationId);
      if (idleTimerId !== null) clearTimeout(idleTimerId);
      clearTimeout(resizeTimer);
      clearTimeout(settleTimer);
      window.removeEventListener("scroll", handleScrollWake);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("load", measureSectionOne);
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (externalPluckRef) {
        externalPluckRef.current = null;
      }
    };
  }, [sectionOneId, externalPluckRef]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="scroll-stage-canvas"
      data-stage="lotus"
      data-lotus-opacity="1.00"
      data-lotus-center-y="441.0"
      data-sitar-reveal="0.00"
      data-lotus-rotation="0"
      data-tier-count="5"
      data-petal-count="50"
      data-stamen-count="60"
      data-max-bend="0.0"
      data-glitter-count="0"
      data-idle-phase="0.00"
      data-audio-engine="none"
      className="fixed inset-0 pointer-events-none z-0 select-none"
      aria-hidden="true"
    />
  );
}
