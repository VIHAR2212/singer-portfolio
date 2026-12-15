"use client";

import React, { useRef, useState } from "react";
import { Play, Pause, RotateCcw, RotateCw } from "lucide-react";
import {
  DEVOTIONAL_LYRIC_LINES,
  ONE_UI_EQ_BAR_COUNT,
  computeArcDashOffset,
  computeCircularSeekProgress,
  formatTimeMMSS,
  getActiveLyricIndex,
  getOneUiEqualizerBars,
} from "@/lib/stage-choreography";

export interface DevotionalSanctumPlayerProps {
  title: string;
  ragaLabel: string;
  artistName?: string;
  subtitle?: string;
  durationSeconds?: number;
  progressPercent: number;
  isPlaying: boolean;
  auraActive: boolean;
  stringPluckActive?: boolean;
  onTogglePlay: () => void;
  onSeekPercent: (nextPercent: number) => void;
  onSkipSeconds: (deltaSeconds: number) => void;
  onToggleTanpura: () => void;
}

const round2 = (v: number) => Math.round(v * 100) / 100;

const SVG_SIZE = 248;
const CENTER = SVG_SIZE / 2;
const RING_RADIUS = 104;
const RING_CIRCUMFERENCE = round2(2 * Math.PI * RING_RADIUS);

// 12 subtle radial brass ticks around the Swara-Chakra perimeter (rounded to 2dp for deterministic SSR hydration)
const SWARA_TICKS = Array.from({ length: 12 }, (_, idx) => {
  const angle = (idx / 12) * Math.PI * 2 - Math.PI / 2;
  const rInner = RING_RADIUS + 8;
  const rOuter = RING_RADIUS + (idx % 3 === 0 ? 15 : 11);
  return {
    idx,
    x1: round2(CENTER + Math.cos(angle) * rInner),
    y1: round2(CENTER + Math.sin(angle) * rInner),
    x2: round2(CENTER + Math.cos(angle) * rOuter),
    y2: round2(CENTER + Math.sin(angle) * rOuter),
    major: idx % 3 === 0,
  };
});

// 20 deterministic symmetric Samsung One UI 9.5 equalizer bars (2dp-rounded for clean SSR hydration)
const ONE_UI_EQ_BARS = getOneUiEqualizerBars(ONE_UI_EQ_BAR_COUNT);

export default function DevotionalSanctumPlayer({
  title,
  ragaLabel,
  artistName = "Sonal Makwana",
  subtitle,
  durationSeconds = 228,
  progressPercent,
  isPlaying,
  auraActive,
  stringPluckActive = false,
  onTogglePlay,
  onSeekPercent,
  onSkipSeconds,
  onToggleTanpura,
}: DevotionalSanctumPlayerProps) {
  const chakraRef = useRef<HTMLDivElement | null>(null);
  const [isDraggingSeek, setIsDraggingSeek] = useState(false);

  const clampedProgress = Math.max(0, Math.min(100, progressPercent));
  const dashOffset = round2(computeArcDashOffset(RING_CIRCUMFERENCE, clampedProgress));
  const elapsedSeconds = (clampedProgress / 100) * durationSeconds;
  const activeLyricIdx = getActiveLyricIndex(clampedProgress, DEVOTIONAL_LYRIC_LINES.length);
  const activeLyric = DEVOTIONAL_LYRIC_LINES[activeLyricIdx];

  // Progress head bead coordinates along the circular SVG track (starting at 12 o'clock)
  const headAngle = (clampedProgress / 100) * Math.PI * 2 - Math.PI / 2;
  const headX = round2(CENTER + Math.cos(headAngle) * RING_RADIUS);
  const headY = round2(CENTER + Math.sin(headAngle) * RING_RADIUS);

  const formattedRaga = ragaLabel.toLowerCase().includes("raga")
    ? ragaLabel
    : `Raga ${ragaLabel}`;

  const seekFromClientPoint = (clientX: number, clientY: number) => {
    const el = chakraRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const nextPercent = computeCircularSeekProgress(cx, cy, clientX, clientY);
    onSeekPercent(nextPercent);
  };

  const handleRingPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingSeek(true);
    seekFromClientPoint(e.clientX, e.clientY);
  };

  const handleRingPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDraggingSeek) return;
    seekFromClientPoint(e.clientX, e.clientY);
  };

  const handleRingPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isDraggingSeek) {
      setIsDraggingSeek(false);
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleRingKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      onSkipSeconds(10);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      onSkipSeconds(-10);
    }
  };

  return (
    <div
      data-testid="jharokha-sanctum-player"
      data-playing={isPlaying ? "true" : "false"}
      data-tanpura={auraActive ? "true" : "false"}
      className="relative mx-auto w-full max-w-[440px] sm:max-w-[500px] bg-[rgba(18,14,10,0.94)] border border-[#e2c16b]/35 p-2 sm:p-3 shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
      style={{
        borderRadius: "999px 999px 24px 24px / 220px 220px 24px 24px",
      }}
    >
      {/* Inner Sculpted Hairline Gold Jharokha Arch Frame */}
      <div
        className="relative overflow-hidden border border-[#e2c16b]/30 px-3.5 pt-7 pb-4 sm:px-8 sm:pt-9 sm:pb-6 flex flex-col items-center text-center"
        style={{
          borderRadius: "999px 999px 18px 18px / 212px 212px 18px 18px",
          background:
            "radial-gradient(ellipse 85% 58% at 50% 24%, rgba(226, 193, 107, 0.12) 0%, rgba(28, 20, 12, 0.94) 54%, rgba(16, 12, 8, 0.98) 100%)",
        }}
      >
        {/* Subtle Temple Arch Kalash Finial Emblem */}
        <div className="flex flex-col items-center gap-1.5 mb-3 sm:mb-4">
          <svg
            width="44"
            height="14"
            viewBox="0 0 44 14"
            fill="none"
            aria-hidden="true"
            className="text-[#e2c16b]"
          >
            <path
              d="M2 11C10 11 16 8 22 2C28 8 34 11 42 11"
              stroke="currentColor"
              strokeWidth="1"
              strokeOpacity="0.65"
            />
            <circle cx="22" cy="7.5" r="2.2" fill="currentColor" />
            <circle cx="13" cy="10.2" r="1.1" fill="currentColor" fillOpacity="0.6" />
            <circle cx="31" cy="10.2" r="1.1" fill="currentColor" fillOpacity="0.6" />
          </svg>
          <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.26em] text-[#e2c16b]/90">
            Featured Devotional Song
          </span>
        </div>

        {/* Unified Circular Swara-Chakra Player */}
        <div
          ref={chakraRef}
          className="relative w-[212px] h-[212px] sm:w-[238px] sm:h-[238px] flex items-center justify-center my-1 select-none"
        >
          {/* 3 Pure-CSS GPU Nada Sound Ripples (transform: scale + opacity only) */}
          {isPlaying && (
            <div
              data-testid="nada-ripples"
              className="absolute inset-4 pointer-events-none"
              aria-hidden="true"
            >
              <span className="nada-ripple absolute inset-0 rounded-full border border-[#e2c16b]/50" />
              <span className="nada-ripple nada-ripple-delay-1 absolute inset-0 rounded-full border border-[#e2c16b]/40" />
              <span className="nada-ripple nada-ripple-delay-2 absolute inset-0 rounded-full border border-[#e2c16b]/30" />
            </div>
          )}

          {/* Interactive Circular SVG Seek Track */}
          <svg
            viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
            role="slider"
            tabIndex={0}
            aria-label="Seek Ram Aayenge audio progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(clampedProgress)}
            data-testid="swara-chakra-seek"
            onPointerDown={handleRingPointerDown}
            onPointerMove={handleRingPointerMove}
            onPointerUp={handleRingPointerUp}
            onPointerCancel={handleRingPointerUp}
            onKeyDown={handleRingKeyDown}
            className="absolute inset-0 w-full h-full cursor-pointer touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e2c16b] rounded-full"
          >
            <defs>
              <linearGradient id="swaraGoldArc" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fff1bf" />
                <stop offset="50%" stopColor="#e2c16b" />
                <stop offset="100%" stopColor="#b8893a" />
              </linearGradient>
            </defs>

            {/* Outer 12 Swara Brass Ticks */}
            {SWARA_TICKS.map((t) => (
              <line
                key={t.idx}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                stroke="#e2c16b"
                strokeOpacity={t.major ? 0.55 : 0.22}
                strokeWidth={t.major ? 1.4 : 0.9}
                strokeLinecap="round"
              />
            ))}

            {/* Wide Invisible Hit Band for Effortless Thumb Seeking */}
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RING_RADIUS}
              fill="none"
              stroke="transparent"
              strokeWidth={28}
            />

            {/* Recessed Track Rail */}
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RING_RADIUS}
              fill="none"
              stroke="rgba(226, 193, 107, 0.16)"
              strokeWidth={4.5}
            />

            {/* Active Golden Progress Arc */}
            <circle
              cx={CENTER}
              cy={CENTER}
              r={RING_RADIUS}
              fill="none"
              stroke="url(#swaraGoldArc)"
              strokeWidth={5}
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${CENTER} ${CENTER})`}
              className="transition-[stroke-dashoffset] duration-150 ease-out"
            />

            {/* Tactile Progress Head Bead */}
            <circle
              cx={headX}
              cy={headY}
              r={6.5}
              fill="#fff3cc"
              stroke="#14110e"
              strokeWidth={2}
            />
          </svg>

          {/* Central Sculpted Brass-Grooved Disc */}
          <div
            className={`relative w-[150px] h-[150px] sm:w-[168px] sm:h-[168px] rounded-full border border-[#e2c16b]/40 flex items-center justify-center shadow-[inset_0_0_24px_rgba(0,0,0,0.9),0_10px_28px_rgba(0,0,0,0.75)] pointer-events-none ${
              isPlaying ? "animate-spin" : ""
            }`}
            style={{
              animationDuration: "14s",
              background:
                "repeating-radial-gradient(circle at center, #1b140d 0px, #1b140d 3px, #251b11 3.5px, #15100a 6px)",
            }}
          >
            {/* Concentric Etched Brass Rings */}
            <div className="w-[116px] h-[116px] sm:w-[130px] sm:h-[130px] rounded-full border border-[#e2c16b]/25 flex items-center justify-center">
              <div className="w-[88px] h-[88px] sm:w-[98px] sm:h-[98px] rounded-full border border-[#e2c16b]/35 bg-[radial-gradient(circle,#2f2213_0%,#14110e_80%)]" />
            </div>
          </div>

          {/* Central Play / Pause Button (56x56 touch target) */}
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? `Pause ${title}` : `Play ${title}`}
            className="absolute z-10 w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-full bg-gradient-to-br from-[#f6dfa1] via-[#e2c16b] to-[#b8893a] text-[#14110e] flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.85)] ring-4 ring-[#14110e]/85 hover:brightness-110 active:scale-95 transition-transform duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#fff4cc]"
          >
            {isPlaying ? (
              <Pause className="w-6 h-6 fill-current" />
            ) : (
              <Play className="w-6 h-6 fill-current ml-0.5" />
            )}
          </button>
        </div>

        {/* Title, Raga Subtitle & Crisp Tabular Time */}
        <div className="mt-3 sm:mt-4 space-y-1">
          <h3 className="font-serif-luxury text-3xl sm:text-4xl text-[#F5EBDD] font-normal tracking-wide leading-tight">
            {title}
          </h3>
          <p className="text-xs sm:text-[13px] tracking-[0.16em] uppercase text-[#e2c16b] font-medium">
            {title} &bull; {formattedRaga}
          </p>
          <div className="flex items-center justify-center gap-2 text-[11px] font-mono tabular-nums text-[#A39888] pt-0.5">
            <span>{artistName}</span>
            <span className="text-[#e2c16b]/40">&middot;</span>
            <span data-testid="sanctum-time-display" className="text-[#D8CDC0]">
              {formatTimeMMSS(elapsedSeconds)} / {formatTimeMMSS(durationSeconds)}
            </span>
          </div>
        </div>

        {/* Serene Devanagari Poetic Lyric Line (gently cycles during playback without vertical shift) */}
        <div className="mt-3.5 w-full border-t border-b border-[#e2c16b]/15 py-2.5 px-2 min-h-[72px] flex items-center justify-center">
          <p
            key={activeLyricIdx}
            data-testid="devotional-lyric-line"
            lang="hi"
            className="font-serif-devanagari text-sm sm:text-base text-[#f3dfb0] leading-relaxed tracking-normal transition-opacity duration-500"
          >
            &ldquo;{activeLyric}&rdquo;
          </p>
        </div>

        {subtitle && (
          <p className="mt-2.5 text-xs text-[#B8AA96] font-light leading-relaxed max-w-sm line-clamp-2">
            {subtitle}
          </p>
        )}

        {/* Compact One-Thumb Bottom Control Bar */}
        <div className="mt-4 w-full flex items-center justify-between gap-1.5 sm:gap-2.5">
          <button
            type="button"
            onClick={() => onSkipSeconds(-10)}
            aria-label="Rewind 10 seconds"
            className="min-h-[42px] sm:min-h-[44px] px-2.5 sm:px-3 rounded-full border border-[#e2c16b]/25 bg-[#1a140e] text-[#D8CDC0] hover:border-[#e2c16b]/60 hover:text-[#F5EBDD] active:scale-95 transition-colors flex items-center justify-center gap-1 text-[11px] sm:text-xs font-mono whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#e2c16b] shrink-0" />
            <span>10s</span>
          </button>

          <button
            type="button"
            onClick={onToggleTanpura}
            aria-pressed={auraActive}
            aria-label="Toggle Koto and Mandolin harmonic accompaniment"
            data-testid="tanpura-drone-toggle"
            data-eq-active={isPlaying || auraActive || stringPluckActive ? "true" : "false"}
            className={`min-h-[42px] sm:min-h-[44px] flex-1 min-w-0 max-w-[236px] px-4 sm:px-5 rounded-full border transition-colors active:scale-[0.98] flex items-center justify-center ${
              auraActive
                ? "bg-[#23190f] border-[#e2c16b]/85 shadow-[inset_0_0_16px_rgba(226,193,107,0.16)]"
                : "bg-[#1a140e] border-[#e2c16b]/30 hover:border-[#e2c16b]/65"
            }`}
          >
            {/* Samsung One UI 9.5 Media Player / Now Bar 20-bar symmetrical capsule equalizer (zero text) */}
            <span
              data-testid="oneui-equalizer-bars"
              className="flex items-center justify-between w-full h-6 overflow-hidden"
              aria-hidden="true"
            >
              {ONE_UI_EQ_BARS.map((bar) => {
                const eqAnimating = isPlaying || auraActive || stringPluckActive;
                const midScale = round2((bar.minActiveScale + bar.maxActiveScale) * 0.52);
                const barOpacity = eqAnimating
                  ? bar.opacity
                  : round2(Math.max(0.32, bar.opacity * 0.85));

                return (
                  <span
                    key={bar.index}
                    data-eq-bar="true"
                    className={`oneui-eq-bar w-[2.5px] h-full rounded-full shrink-0 ${
                      eqAnimating ? "oneui-eq-bar-active" : ""
                    }`}
                    style={
                      {
                        opacity: barOpacity,
                        transform: eqAnimating ? undefined : `scaleY(${bar.idleScale})`,
                        background: bar.isCoreGlow
                          ? "linear-gradient(180deg, #f3dfaa 0%, #e2c16b 58%, #f3dfaa 100%)"
                          : "#e2c16b",
                        boxShadow: bar.isCoreGlow
                          ? "0 0 7px rgba(243, 223, 170, 0.48)"
                          : undefined,
                        "--eq-min": `${bar.minActiveScale}`,
                        "--eq-mid": `${midScale}`,
                        "--eq-max": `${bar.maxActiveScale}`,
                        "--eq-delay": `${bar.delaySec}s`,
                        "--eq-dur": `${bar.durationSec}s`,
                      } as React.CSSProperties
                    }
                  />
                );
              })}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSkipSeconds(10)}
            aria-label="Forward 10 seconds"
            className="min-h-[42px] sm:min-h-[44px] px-2.5 sm:px-3 rounded-full border border-[#e2c16b]/25 bg-[#1a140e] text-[#D8CDC0] hover:border-[#e2c16b]/60 hover:text-[#F5EBDD] active:scale-95 transition-colors flex items-center justify-center gap-1 text-[11px] sm:text-xs font-mono whitespace-nowrap shrink-0"
          >
            <span>10s</span>
            <RotateCw className="w-3.5 h-3.5 text-[#e2c16b] shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );
}
