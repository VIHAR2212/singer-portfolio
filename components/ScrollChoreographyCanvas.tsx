"use client";

import React, { useEffect, useRef } from "react";
import {
  type RagaNote,
  type SitarStringGeometry,
  type PetalSpec,
  type StamenSpec,
  type GlitterParticle,
  type LotusWindState,
  clamp,
  smoothstep,
  computeStageChoreography,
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
  getRagaYamanNoteForStep,
  getRagaNoteForStringIndex,
} from "@/lib/stage-choreography";
import { sitarAudio } from "@/lib/sitar-audio";

export interface ScrollChoreographyCanvasProps {
  sectionOneId?: string;
  onNotePlucked?: (note: RagaNote, source: "scroll" | "hover" | "welcome") => void;
  externalPluckRef?: React.MutableRefObject<((stringIndex: number, intensity?: number) => void) | null>;
}

/**
 * Evaluates a point and perpendicular unit normal along a petal's flexing cantilever spine.
 * At u = 0 (attached base) bend is 0; at u = 1 (petal tip) bend is 100% (`u^2` beam curve).
 */
function sampleBentSpine(
  innerR: number,
  len: number,
  bendX: number,
  bendY: number,
  tipAsymPx: number,
  u: number
) {
  const b = u * u;
  const x = bendX * b + tipAsymPx * u * u;
  const y = -(innerR + len * u) + bendY * b;

  const dx = 2 * u * (bendX + tipAsymPx);
  const dy = -len + 2 * u * bendY;
  const dLen = Math.hypot(dx, dy) || 1;
  const nx = -dy / dLen;
  const ny = dx / dLen;

  return { x, y, nx, ny };
}

/**
 * Botanical Padma petal width envelope (0..1) along normalized axis u (0 = base, 1 = ogee tip).
 */
function petalWidthProfile(u: number): number {
  if (u <= 0) return 0.36;
  if (u >= 1) return 0;
  if (u < 0.36) {
    const t = u / 0.36;
    return 0.36 + 0.64 * Math.sin(t * Math.PI * 0.5);
  }
  const t = (u - 0.36) / 0.64;
  const arch = Math.pow(Math.cos(t * Math.PI * 0.5), 1.18);
  const ogeePinch = 1 - 0.14 * Math.sin(t * Math.PI);
  return Math.max(0, arch * ogeePinch);
}

/**
 * Renders one sculpted 3D metallic gold botanical lotus petal with ZERO `ctx.clip()` and ZERO `shadowBlur`
 * for silky 60fps performance across both GPU and CPU renderers:
 * - Soft dark ambient-occlusion underside cast shadow
 * - Deep espresso-bronze to burnished antique-gold longitudinal metallic gradient
 * - 3D cupped cross-lighting gradient (deep bronze side troughs + bright brushed-gold dorsal ridge + rim catchlight)
 * - 5–7 dynamically deforming curved longitudinal botanical veins following the bent geometry
 * - Crisp metallic gold rim bevel, lit-edge catchlight, and gleaming gold apex bead
 */
function drawSculpted3DPetal(
  ctx: CanvasRenderingContext2D,
  petal: PetalSpec,
  baseRadius: number
): { tipLocalX: number; tipLocalY: number } {
  const innerR = baseRadius * petal.innerRatio;
  const outerR = baseRadius * petal.outerRatio;
  const len = outerR - innerR;
  const halfW = baseRadius * petal.halfWidthRatio;
  const tipAsymPx = halfW * petal.tipAsymmetry;

  const samples = 8;
  const spinePts: Array<{ x: number; y: number; nx: number; ny: number; wL: number; wR: number }> = [];

  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const sp = sampleBentSpine(innerR, len, petal.bendX, petal.bendY, tipAsymPx, u);
    const prof = petalWidthProfile(u);
    spinePts.push({
      ...sp,
      wL: halfW * prof * petal.leftFullness,
      wR: halfW * prof * petal.rightFullness,
    });
  }

  const tip = spinePts[samples];
  const mid = spinePts[4];

  const tracePetalOutline = (offsetX = 0, offsetY = 0, widthScale = 1) => {
    ctx.beginPath();
    const p0 = spinePts[0];
    ctx.moveTo(
      p0.x - p0.nx * p0.wL * widthScale + offsetX,
      p0.y - p0.ny * p0.wL * widthScale + offsetY
    );
    for (let i = 1; i <= samples; i++) {
      const p = spinePts[i];
      ctx.lineTo(
        p.x - p.nx * p.wL * widthScale + offsetX,
        p.y - p.ny * p.wL * widthScale + offsetY
      );
    }
    for (let i = samples - 1; i >= 0; i--) {
      const p = spinePts[i];
      ctx.lineTo(
        p.x + p.nx * p.wR * widthScale + offsetX,
        p.y + p.ny * p.wR * widthScale + offsetY
      );
    }
    ctx.closePath();
  };

  // Global warm studio light from upper-left (-2.35 rad)
  const localLightAngle = -2.35 - petal.theta;
  const lightSide = Math.cos(localLightAngle);
  const tierLightBoost = petal.tier * 0.085 + petal.shadeBias;

  // 1. Sculpted underside ambient-occlusion cast shadow
  const shOffX = Math.sin(petal.theta) * 3.8 + petal.bendX * 0.12;
  const shOffY = Math.cos(petal.theta) * 3.8 + 2.4;
  tracePetalOutline(shOffX, shOffY, 1.045);
  ctx.fillStyle = "rgba(4, 2, 1, 0.62)";
  ctx.fill();

  // 2. Base metallic longitudinal gradient (deep bronze AO root -> antique gold -> warm champagne tip)
  const baseGrad = ctx.createLinearGradient(0, -innerR, tip.x, tip.y);
  if (petal.tier === 0) {
    baseGrad.addColorStop(0, "#100a05");
    baseGrad.addColorStop(0.26, "#2c1d0e");
    baseGrad.addColorStop(0.58, "#67481e");
    baseGrad.addColorStop(0.85, "#b38739");
    baseGrad.addColorStop(1, "#e5c570");
  } else if (petal.tier === 1) {
    baseGrad.addColorStop(0, "#150e07");
    baseGrad.addColorStop(0.26, "#3d2812");
    baseGrad.addColorStop(0.58, "#825d25");
    baseGrad.addColorStop(0.85, "#c89c47");
    baseGrad.addColorStop(1, "#efd385");
  } else if (petal.tier === 2) {
    baseGrad.addColorStop(0, "#1c1209");
    baseGrad.addColorStop(0.24, "#4f3518");
    baseGrad.addColorStop(0.56, "#9a702f");
    baseGrad.addColorStop(0.85, "#daaf56");
    baseGrad.addColorStop(1, "#f6df98");
  } else {
    baseGrad.addColorStop(0, "#24170b");
    baseGrad.addColorStop(0.24, "#61421d");
    baseGrad.addColorStop(0.55, "#b18439");
    baseGrad.addColorStop(0.85, "#e6c068");
    baseGrad.addColorStop(1, "#fcebb4");
  }

  tracePetalOutline(0, 0, 1);
  ctx.fillStyle = baseGrad;
  ctx.fill();

  // 3. 3D Cupped Cross-Lighting Gradient painted cleanly over the exact same petal silhouette (no clip needed!)
  const gx1 = mid.x - mid.nx * halfW * 1.02;
  const gy1 = mid.y - mid.ny * halfW * 1.02;
  const gx2 = mid.x + mid.nx * halfW * 1.02;
  const gy2 = mid.y + mid.ny * halfW * 1.02;
  const cupGrad = ctx.createLinearGradient(gx1, gy1, gx2, gy2);

  const ridgePos = clamp(0.5 + lightSide * 0.14, 0.34, 0.66);
  const leftLitBoost = lightSide < 0 ? 0.28 : 0.06;
  const rightLitBoost = lightSide >= 0 ? 0.28 : 0.06;

  cupGrad.addColorStop(0, `rgba(255, 242, 198, ${leftLitBoost})`);
  cupGrad.addColorStop(0.15, "rgba(8, 5, 2, 0.56)");
  cupGrad.addColorStop(clamp(ridgePos - 0.14, 0.18, 0.45), "rgba(176, 132, 54, 0.14)");
  cupGrad.addColorStop(
    ridgePos,
    `rgba(255, 243, 202, ${clamp(0.35 + tierLightBoost * 0.45, 0.22, 0.5)})`
  );
  cupGrad.addColorStop(clamp(ridgePos + 0.15, 0.55, 0.82), "rgba(160, 118, 46, 0.12)");
  cupGrad.addColorStop(0.85, "rgba(7, 4, 2, 0.6)");
  cupGrad.addColorStop(1, `rgba(255, 242, 198, ${rightLitBoost})`);

  ctx.fillStyle = cupGrad;
  ctx.fill();

  // 4. Crisp metallic gold outer rim bevel (same active path)
  ctx.strokeStyle = petal.tier >= 2 ? "rgba(246, 222, 152, 0.88)" : "rgba(226, 193, 107, 0.78)";
  ctx.lineWidth = petal.tier >= 2 ? 1.15 : 1.0;
  ctx.lineJoin = "round";
  ctx.stroke();

  // 5. Fine curved longitudinal veins deforming dynamically with bent petal geometry
  const veinFractions =
    petal.tier <= 1 ? [-0.64, -0.38, -0.17, 0, 0.17, 0.38, 0.64] : [-0.48, -0.22, 0, 0.22, 0.48];
  for (const frac of veinFractions) {
    const isMidrib = frac === 0;
    const startIdx = isMidrib ? 1 : Math.abs(frac) > 0.45 ? 2 : 1;
    const endIdx = isMidrib ? samples : Math.abs(frac) > 0.45 ? samples - 2 : samples - 1;

    ctx.beginPath();
    for (let i = startIdx; i <= endIdx; i++) {
      const sp = spinePts[i];
      const w = frac < 0 ? sp.wL : sp.wR;
      const vx = sp.x + sp.nx * (w * frac);
      const vy = sp.y + sp.ny * (w * frac);
      if (i === startIdx) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }

    if (isMidrib) {
      ctx.strokeStyle = "rgba(38, 24, 9, 0.45)";
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 243, 204, 0.58)";
      ctx.lineWidth = 0.78;
      ctx.stroke();
    } else {
      const alpha = Math.abs(frac) > 0.45 ? 0.18 : 0.28;
      ctx.strokeStyle = `rgba(244, 218, 146, ${alpha})`;
      ctx.lineWidth = Math.abs(frac) > 0.45 ? 0.48 : 0.62;
      ctx.stroke();
    }
  }

  // 6. Bright specular rim catchlight on the lit cupped edge
  ctx.beginPath();
  const litSign = lightSide < 0 ? -1 : 1;
  for (let i = 2; i <= samples; i++) {
    const p = spinePts[i];
    const w = litSign < 0 ? p.wL : p.wR;
    const ex = p.x + p.nx * w * litSign;
    const ey = p.y + p.ny * w * litSign;
    if (i === 2) ctx.moveTo(ex, ey);
    else ctx.lineTo(ex, ey);
  }
  ctx.strokeStyle = "rgba(255, 248, 222, 0.62)";
  ctx.lineWidth = 0.9;
  ctx.stroke();

  // 7. Gleaming gold apex pearl catchlight
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, petal.tier === 0 ? 1.65 : 1.35, 0, Math.PI * 2);
  ctx.fillStyle = "#fff6d8";
  ctx.fill();

  return { tipLocalX: tip.x, tipLocalY: tip.y };
}

function drawTierOcclusionShadow(ctx: CanvasRenderingContext2D, radius: number, strength: number) {
  const ao = ctx.createRadialGradient(0, 0, radius * 0.22, 0, 0, radius);
  ao.addColorStop(0, `rgba(5, 3, 1, ${strength})`);
  ao.addColorStop(0.62, `rgba(7, 4, 2, ${strength * 0.74})`);
  ao.addColorStop(1, "rgba(7, 4, 2, 0)");
  ctx.fillStyle = ao;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawWindSwayingStamens(
  ctx: CanvasRenderingContext2D,
  stamens: StamenSpec[],
  baseRadius: number
) {
  for (const s of stamens) {
    ctx.save();
    ctx.rotate(s.theta);

    const r0 = baseRadius * s.innerRatio;
    const r1 = baseRadius * s.outerRatio;
    const len = r1 - r0;
    const midX = baseRadius * s.curveBias + s.bendX * 0.38;
    const midY = -(r0 + len * 0.54) + s.bendY * 0.35;
    const tipX = s.bendX;
    const tipY = -r1 + s.bendY;

    ctx.beginPath();
    ctx.moveTo(0, -r0);
    ctx.quadraticCurveTo(midX, midY, tipX, tipY);
    ctx.strokeStyle = "rgba(232, 200, 118, 0.82)";
    ctx.lineWidth = 0.85;
    ctx.stroke();

    const tilt = Math.atan2(tipX - midX, -(tipY - midY));
    ctx.translate(tipX, tipY);
    ctx.rotate(tilt);

    ctx.beginPath();
    ctx.ellipse(-0.7, -1.2, 1.05, 2.05, -0.1, 0, Math.PI * 2);
    ctx.ellipse(0.7, -1.2, 1.05, 2.05, 0.1, 0, Math.PI * 2);
    ctx.fillStyle = "#f2d687";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-0.4, -1.9, 0.7, 0, Math.PI * 2);
    ctx.fillStyle = "#fff8df";
    ctx.fill();

    ctx.restore();
  }
}

function bake3DKarnika(baseRadius: number, dpr: number): { canvas: HTMLCanvasElement; cssSize: number } {
  const rPod = baseRadius * 0.155;
  const cssSize = Math.ceil(rPod * 3.1);
  const pixelSize = Math.max(64, Math.round(cssSize * dpr));
  const half = cssSize / 2;

  const off = document.createElement("canvas");
  off.width = pixelSize;
  off.height = pixelSize;
  const ctx = off.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.translate(half, half);

  drawTierOcclusionShadow(ctx, rPod * 1.38, 0.85);

  const domeGrad = ctx.createRadialGradient(-rPod * 0.3, -rPod * 0.3, rPod * 0.06, 0, 0, rPod);
  domeGrad.addColorStop(0, "#fff2c6");
  domeGrad.addColorStop(0.28, "#e5c16a");
  domeGrad.addColorStop(0.65, "#9c7029");
  domeGrad.addColorStop(0.88, "#4c3211");
  domeGrad.addColorStop(1, "#221507");

  ctx.beginPath();
  ctx.arc(0, 0, rPod, 0, Math.PI * 2);
  ctx.fillStyle = domeGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, rPod, 0, Math.PI * 2);
  ctx.strokeStyle = "#f7e09e";
  ctx.lineWidth = 1.45;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, rPod * 0.86, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(42, 26, 8, 0.65)";
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, rPod * 0.82, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255, 241, 198, 0.45)";
  ctx.lineWidth = 0.65;
  ctx.stroke();

  const drawRecessedSeedCavity = (sx: number, sy: number, cavityR: number) => {
    const pitGrad = ctx.createRadialGradient(
      sx + cavityR * 0.28,
      sy + cavityR * 0.28,
      cavityR * 0.1,
      sx,
      sy,
      cavityR
    );
    pitGrad.addColorStop(0, "#3d280e");
    pitGrad.addColorStop(0.65, "#190f05");
    pitGrad.addColorStop(1, "#0b0702");

    ctx.beginPath();
    ctx.arc(sx, sy, cavityR, 0, Math.PI * 2);
    ctx.fillStyle = pitGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(sx, sy, cavityR, -0.25, Math.PI * 0.72);
    ctx.strokeStyle = "rgba(255, 238, 188, 0.75)";
    ctx.lineWidth = 0.75;
    ctx.stroke();

    const seedR = cavityR * 0.56;
    const seedGrad = ctx.createRadialGradient(
      sx - seedR * 0.35,
      sy - seedR * 0.35,
      seedR * 0.1,
      sx,
      sy,
      seedR
    );
    seedGrad.addColorStop(0, "#fff6d8");
    seedGrad.addColorStop(0.55, "#d1a447");
    seedGrad.addColorStop(1, "#553813");

    ctx.beginPath();
    ctx.arc(sx + cavityR * 0.06, sy + cavityR * 0.06, seedR, 0, Math.PI * 2);
    ctx.fillStyle = seedGrad;
    ctx.fill();
  };

  const baseCavityR = Math.max(2.6, rPod * 0.125);
  drawRecessedSeedCavity(0, 0, baseCavityR * 1.12);

  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6;
    drawRecessedSeedCavity(Math.cos(a) * rPod * 0.36, Math.sin(a) * rPod * 0.36, baseCavityR * 0.96);
  }

  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12 + Math.PI / 12;
    drawRecessedSeedCavity(Math.cos(a) * rPod * 0.66, Math.sin(a) * rPod * 0.66, baseCavityR * 0.82);
  }

  return { canvas: off, cssSize };
}

/**
 * Pre-bakes the complete resting 4-tier 38-petal sculpted 3D lotus + 36 stamens + 3D Karnika
 * onto a crisp HiDPI offscreen canvas for <0.2ms single-blit drawing whenever the lotus is at rest.
 */
function bakeRestLotus(
  restState: LotusWindState,
  baseRadius: number,
  dpr: number,
  bakedKarnika: { canvas: HTMLCanvasElement; cssSize: number }
): { canvas: HTMLCanvasElement; cssSize: number } {
  const cssSize = Math.ceil(baseRadius * 2.5);
  const pixelSize = Math.max(64, Math.round(cssSize * dpr));
  const half = cssSize / 2;

  const off = document.createElement("canvas");
  off.width = pixelSize;
  off.height = pixelSize;
  const ctx = off.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.translate(half, half);

  drawTierOcclusionShadow(ctx, baseRadius * 1.12, 0.54);

  const tierShadowRadii = [
    baseRadius * 0.82,
    baseRadius * 0.63,
    baseRadius * 0.46,
    baseRadius * 0.3,
  ];
  const tierShadowStrengths = [0.64, 0.7, 0.76, 0.8];

  for (let tier = 0; tier < 4; tier++) {
    for (let i = 0; i < restState.petals.length; i++) {
      const petal = restState.petals[i];
      if (petal.tier !== tier) continue;
      ctx.save();
      ctx.rotate(petal.theta);
      drawSculpted3DPetal(ctx, petal, baseRadius);
      ctx.restore();
    }
    drawTierOcclusionShadow(ctx, tierShadowRadii[tier], tierShadowStrengths[tier]);
  }

  drawWindSwayingStamens(ctx, restState.stamens, baseRadius);

  const kHalf = bakedKarnika.cssSize / 2;
  ctx.drawImage(bakedKarnika.canvas, -kHalf, -kHalf, bakedKarnika.cssSize, bakedKarnika.cssSize);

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
    const fadeIn = smoothstep(clamp(lifeT / 0.14, 0, 1));
    const fadeOut = 1 - smoothstep(clamp((lifeT - 0.25) / 0.75, 0, 1));
    const twinkle = 0.62 + 0.38 * Math.sin(p.twinklePhase + p.age * p.twinkleSpeed);
    const alpha = fadeIn * fadeOut * twinkle * globalAlpha;
    if (alpha <= 0.01) continue;

    if (p.trail.length > 1) {
      for (let i = 1; i < p.trail.length; i++) {
        const prev = p.trail[i - 1];
        const curr = p.trail[i];
        const segT = i / (p.trail.length - 1);
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.strokeStyle =
          p.hueShift > 0.5
            ? `rgba(246, 222, 152, ${alpha * segT * 0.52})`
            : `rgba(226, 193, 107, ${alpha * segT * 0.46})`;
        ctx.lineWidth = Math.max(0.45, p.size * 0.4 * segT);
        ctx.lineCap = "round";
        ctx.stroke();
      }
    }

    if (p.kind === "star") {
      const r = p.size * (0.85 + 0.35 * twinkle);
      const inner = r * 0.24;

      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.1);
      halo.addColorStop(0, `rgba(255, 245, 210, ${alpha * 0.76})`);
      halo.addColorStop(0.45, `rgba(226, 193, 107, ${alpha * 0.3})`);
      halo.addColorStop(1, "rgba(226, 193, 107, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 2.1, 0, Math.PI * 2);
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
    let bakedRestLotus: { canvas: HTMLCanvasElement; cssSize: number } | null = null;

    const restLotusSpec = createInitialLotusWindState(202604);
    let lotusState = createInitialLotusWindState(202604);
    let glitterParticles: GlitterParticle[] = [];
    let stringGeoms: SitarStringGeometry[] = computeSitarStringGeometries(width, height, 7);
    let stringWaves = createInitialStringWaves(7);

    let currentLotusOpacity = 1;
    let currentSitarReveal = 0;
    let lastScrollY = window.scrollY;
    let smoothedScrollVel = 0;
    let scrollNoteAccumulator = 0;
    let ragaStepIndex = 0;
    let lastScrollPluckTime = 0;

    let prevMouseY: number | null = null;
    const lastHoverPluckMs = new Array<number>(7).fill(0);

    let animationId = 0;
    let lastFrameTime = performance.now();
    let isTabVisible = !document.hidden;
    let idleFrames = 0;

    const wakeLoop = () => {
      idleFrames = 0;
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
      dpr = isMobile
        ? Math.min(window.devicePixelRatio || 1, 1.5)
        : Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      baseRadius = Math.min(width, height) * (isMobile ? 0.42 : 0.38);
      bakedKarnika = bake3DKarnika(baseRadius, dpr);
      bakedRestLotus = bakeRestLotus(restLotusSpec, baseRadius, dpr, bakedKarnika);
      stringGeoms = computeSitarStringGeometries(width, height, 7);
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
            const speedIntensity = clamp(Math.abs(currY - prevMouseY) / 28, 0.55, 1.2);
            const pluckRatio = clamp(currX / Math.max(1, width), 0.12, 0.88);
            stringWaves[strIdx] = pluckStringWave(
              stringWaves[strIdx],
              speedIntensity,
              pluckRatio
            );

            const ragaNote = getRagaNoteForStringIndex(strIdx);
            sitarAudio.pluck(ragaNote, speedIntensity);
            onNotePluckedRef.current?.(ragaNote, "hover");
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
      if (isTabVisible) {
        wakeLoop();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    const drawBackground = (lotusAlpha: number, sitarAlpha: number) => {
      ctx.fillStyle = "#14110e";
      ctx.fillRect(0, 0, width, height);

      if (lotusAlpha > 0.01) {
        const cx = width * 0.5;
        const cy = height * 0.52;
        const glowR = Math.min(width, height) * 0.64;
        const radial = ctx.createRadialGradient(cx, cy, glowR * 0.04, cx, cy, glowR);
        radial.addColorStop(0, `rgba(226, 193, 107, ${0.14 * lotusAlpha})`);
        radial.addColorStop(0.42, `rgba(148, 104, 38, ${0.075 * lotusAlpha})`);
        radial.addColorStop(0.78, `rgba(42, 28, 15, ${0.04 * lotusAlpha})`);
        radial.addColorStop(1, "rgba(20, 17, 14, 0)");
        ctx.fillStyle = radial;
        ctx.fillRect(0, 0, width, height);
      }

      if (sitarAlpha > 0.01) {
        const stageGlow = ctx.createLinearGradient(0, height * 0.2, width, height * 0.8);
        stageGlow.addColorStop(0, `rgba(226, 193, 107, ${0.055 * sitarAlpha})`);
        stageGlow.addColorStop(0.5, `rgba(120, 86, 36, ${0.025 * sitarAlpha})`);
        stageGlow.addColorStop(1, "rgba(20, 17, 14, 0)");
        ctx.fillStyle = stageGlow;
        ctx.fillRect(0, 0, width, height);
      }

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
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    };

    const drawLotusAndEmitGlitter = (alpha: number, maxBend: number, allowEmit: boolean) => {
      if (alpha <= 0.005) return;

      const cx = width * 0.5;
      const cy = height * 0.52;
      const isMobileViewport = width < 768;
      const maxParticles = isMobileViewport ? 72 : 140;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = alpha * (isMobileViewport ? 0.36 : 0.6);

      // Ultra-fast single-blit when lotus is completely at rest (< 0.2ms)
      if (maxBend < 0.06 && bakedRestLotus) {
        const half = bakedRestLotus.cssSize / 2;
        ctx.drawImage(
          bakedRestLotus.canvas,
          -half,
          -half,
          bakedRestLotus.cssSize,
          bakedRestLotus.cssSize
        );
      } else {
        // Dynamic live wind-bend path with deforming 3D petals, deforming veins, & tip glitter emission
        drawTierOcclusionShadow(ctx, baseRadius * 1.12, 0.54);

        const tierShadowRadii = [
          baseRadius * 0.82,
          baseRadius * 0.63,
          baseRadius * 0.46,
          baseRadius * 0.3,
        ];
        const tierShadowStrengths = [0.64, 0.7, 0.76, 0.8];

        for (let tier = 0; tier < 4; tier++) {
          for (let i = 0; i < lotusState.petals.length; i++) {
            const petal = lotusState.petals[i];
            if (petal.tier !== tier) continue;

            ctx.save();
            ctx.rotate(petal.theta);
            const { tipLocalX, tipLocalY } = drawSculpted3DPetal(ctx, petal, baseRadius);
            ctx.restore();

            if (
              allowEmit &&
              glitterParticles.length < maxParticles &&
              petal.tipSpeed > 8 &&
              (tier <= 2 || Math.random() < 0.5)
            ) {
              const emitProb = clamp((petal.tipSpeed - 8) / 110, 0.08, 0.55);
              if (Math.random() < emitProb) {
                const tipScreen = localPetalToScreen(cx, cy, petal.theta, tipLocalX, tipLocalY);
                const tipVelScreen = localPetalToScreen(0, 0, petal.theta, petal.velX, petal.velY);
                glitterParticles.push(
                  createGlitterParticle(
                    tipScreen.x,
                    tipScreen.y,
                    tipVelScreen.x,
                    Math.max(16, tipVelScreen.y)
                  )
                );
              }
            }
          }
          drawTierOcclusionShadow(ctx, tierShadowRadii[tier], tierShadowStrengths[tier]);
        }

        drawWindSwayingStamens(ctx, lotusState.stamens, baseRadius);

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
      }

      ctx.restore();

      drawGlitterParticles(ctx, glitterParticles, alpha);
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
      lastFrameTime = now;

      const scrollY = window.scrollY;
      const scrollDelta = scrollY - lastScrollY;
      lastScrollY = scrollY;

      const instantVel = scrollDelta / dt;
      smoothedScrollVel += (instantVel - smoothedScrollVel) * Math.min(1, dt * 18);
      if (Math.abs(smoothedScrollVel) < 0.5) smoothedScrollVel = 0;

      const target = computeStageChoreography(scrollY, sectionOneTop, height);
      const lerpFactor = prefersReducedMotion ? 1 : Math.min(1, dt * 10);
      currentLotusOpacity += (target.lotusOpacity - currentLotusOpacity) * lerpFactor;
      currentSitarReveal += (target.sitarReveal - currentSitarReveal) * lerpFactor;

      if (Math.abs(currentLotusOpacity - target.lotusOpacity) < 0.002) {
        currentLotusOpacity = target.lotusOpacity;
      }
      if (Math.abs(currentSitarReveal - target.sitarReveal) < 0.002) {
        currentSitarReveal = target.sitarReveal;
      }

      if (!prefersReducedMotion && currentLotusOpacity > 0.005) {
        lotusState = stepLotusWindBend(lotusState, smoothedScrollVel, dt);
      }
      if (glitterParticles.length > 0) {
        glitterParticles = stepGlitterParticles(glitterParticles, dt, 9);
      }

      stringWaves = stepStringWaves(stringWaves, dt);

      if (currentSitarReveal > 0.35 && Math.abs(scrollDelta) > 0.5) {
        scrollNoteAccumulator += Math.abs(scrollDelta);
        const stepThresholdPx = width < 768 ? 145 : 175;
        if (scrollNoteAccumulator >= stepThresholdPx && now - lastScrollPluckTime >= 195) {
          scrollNoteAccumulator = scrollNoteAccumulator % stepThresholdPx;
          lastScrollPluckTime = now;

          const note = getRagaYamanNoteForStep(ragaStepIndex);
          ragaStepIndex += scrollDelta >= 0 ? 1 : -1;

          const intensity = clamp(0.75 + Math.abs(smoothedScrollVel) / 2200, 0.72, 1.18);
          const pluckPos = 0.24 + ((note.index * 0.095) % 0.56);
          stringWaves[note.stringIndex] = pluckStringWave(
            stringWaves[note.stringIndex],
            intensity,
            pluckPos
          );

          sitarAudio.pluck(note, intensity);
          onNotePluckedRef.current?.(note, "scroll");
        }
      }

      let maxBend = 0;
      for (let i = 0; i < lotusState.petals.length; i++) {
        const p = lotusState.petals[i];
        const b = Math.hypot(p.bendX, p.bendY);
        if (b > maxBend) maxBend = b;
      }

      drawBackground(currentLotusOpacity, currentSitarReveal);
      drawLotusAndEmitGlitter(
        currentLotusOpacity,
        maxBend,
        !prefersReducedMotion && currentLotusOpacity > 0.15
      );
      drawSitarStrings(currentSitarReveal);

      canvas.dataset.stage = target.stage;
      canvas.dataset.lotusOpacity = currentLotusOpacity.toFixed(2);
      canvas.dataset.sitarReveal = currentSitarReveal.toFixed(2);
      canvas.dataset.lotusRotation = "0";
      canvas.dataset.petalCount = String(lotusState.petals.length);
      canvas.dataset.stamenCount = String(lotusState.stamens.length);
      canvas.dataset.maxBend = maxBend.toFixed(1);
      canvas.dataset.glitterCount = String(glitterParticles.length);

      // Smart idle sleep when completely settled -> 0% idle CPU & instant frame response
      const anyWaveActive = stringWaves.some((w) => w.amplitude > 0.04 || w.glow > 0.01);
      const isSettled =
        Math.abs(scrollDelta) < 0.1 &&
        Math.abs(smoothedScrollVel) < 0.5 &&
        Math.abs(currentLotusOpacity - target.lotusOpacity) < 0.002 &&
        Math.abs(currentSitarReveal - target.sitarReveal) < 0.002 &&
        maxBend < 0.06 &&
        glitterParticles.length === 0 &&
        !anyWaveActive;

      if (isSettled) {
        idleFrames++;
        if (idleFrames > 6) {
          animationId = 0;
          return;
        }
      } else {
        idleFrames = 0;
      }

      animationId = requestAnimationFrame(render);
    };

    animationId = requestAnimationFrame(render);

    return () => {
      if (animationId) cancelAnimationFrame(animationId);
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
      data-sitar-reveal="0.00"
      data-lotus-rotation="0"
      data-petal-count="38"
      data-stamen-count="36"
      data-max-bend="0.0"
      data-glitter-count="0"
      className="fixed inset-0 pointer-events-none z-0 select-none"
      aria-hidden="true"
    />
  );
}
