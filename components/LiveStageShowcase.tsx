"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Play, Sparkles } from "lucide-react";
import { MEHFIL_MOMENTS, type MehfilMoment } from "@/lib/stage-choreography";

export interface LiveStageShowcaseProps {
  onWatchReel: (moment: MehfilMoment) => void;
  defaultVideoId?: string;
}

export default function LiveStageShowcase({
  onWatchReel,
  defaultVideoId,
}: LiveStageShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeMoment = MEHFIL_MOMENTS[activeIndex] || MEHFIL_MOMENTS[0];

  const handleOpenReel = () => {
    const resolvedVideoId =
      activeIndex === 0 && defaultVideoId ? defaultVideoId : activeMoment.videoId;
    onWatchReel({
      ...activeMoment,
      videoId: resolvedVideoId,
    });
  };

  return (
    <div data-testid="live-stage-showcase" className="mt-10 sm:mt-12 space-y-5">
      {/* Horizontal Thumb-Swipeable Pure-Visual Mehfil Moments Strip ABOVE Main Stage Video */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[10px] sm:text-xs uppercase tracking-[0.12em] sm:tracking-[0.2em] text-[#C4B7A5] font-mono px-0.5">
          <span className="flex items-center gap-1.5 sm:gap-2 text-[#e2c16b] shrink-0">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span>Mehfil Moments</span>
          </span>
          <span className="md:hidden text-[#A39888] whitespace-nowrap shrink-0">
            Swipe to explore &rarr;
          </span>
          <span className="hidden md:inline text-[#A39888]">Select a stage highlight</span>
        </div>

        <div
          data-testid="mehfil-moments-strip"
          className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 -mx-1 px-1 md:mx-0 md:px-0 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible"
        >
          {MEHFIL_MOMENTS.map((moment, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={moment.id}
                type="button"
                aria-pressed={isActive}
                aria-label={`Select ${moment.indexLabel}. ${moment.title} (${moment.duration})`}
                data-testid={`mehfil-card-${moment.id}`}
                onClick={() => setActiveIndex(idx)}
                className={`relative snap-start shrink-0 w-[68vw] max-w-[248px] md:w-auto md:max-w-none aspect-[16/10] rounded-xl overflow-hidden bg-[#14110e] border transition-colors duration-200 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e2c16b] ${
                  isActive
                    ? "border-[#e2c16b] shadow-[0_10px_28px_rgba(0,0,0,0.72)] ring-1 ring-[#e2c16b]/45"
                    : "border-[#e2c16b]/25 hover:border-[#e2c16b]/60"
                }`}
              >
                <Image
                  src={moment.image}
                  alt={moment.title}
                  fill
                  loading="lazy"
                  sizes="(max-width: 768px) 68vw, 380px"
                  className="object-cover"
                  style={{ objectPosition: moment.objectPosition }}
                />
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#120e0a]/75 via-transparent to-[#120e0a]/20 pointer-events-none"
                  aria-hidden="true"
                />
                <span
                  className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider border ${
                    isActive
                      ? "bg-[#e2c16b] text-[#14110e] border-[#e2c16b] font-semibold"
                      : "bg-[rgba(18,14,10,0.92)] text-[#e2c16b] border-[#e2c16b]/35"
                  }`}
                >
                  {moment.indexLabel}
                </span>
                <span className="absolute bottom-2.5 right-2.5 font-mono text-[10px] text-[#F5EBDD] bg-[rgba(18,14,10,0.9)] px-2 py-0.5 rounded-full border border-white/15 tabular-nums">
                  {moment.duration}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Stage Poster Showcase: aspect-[4/5] portrait on mobile, sm:aspect-[16/9] cinematic on desktop */}
      <div
        data-testid="stage-poster-frame"
        className="relative w-full aspect-[4/5] sm:aspect-[16/9] rounded-2xl overflow-hidden bg-[rgba(18,14,10,0.94)] border border-[#e2c16b]/30 shadow-[0_24px_60px_rgba(0,0,0,0.85)] group"
      >
        {/* Active Stage Photograph (Zero <video> or <iframe> mounted on page load) */}
        <Image
          key={activeMoment.id}
          src={activeMoment.image}
          alt={`${activeMoment.title} — Sonal Makwana Live Performance`}
          fill
          loading="lazy"
          sizes="(max-width: 640px) 100vw, (max-width: 1200px) 92vw, 1180px"
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]"
          style={{ objectPosition: activeMoment.objectPosition }}
        />

        {/* Warm Golden Stage-Spotlight Gradients */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(ellipse 68% 45% at 50% 0%, rgba(226, 193, 107, 0.24) 0%, rgba(226, 193, 107, 0.04) 55%, transparent 80%), radial-gradient(ellipse 40% 50% at 15% 10%, rgba(250, 224, 152, 0.12) 0%, transparent 70%)",
          }}
          aria-hidden="true"
        />

        {/* Editorial Bottom Gradient Scrim (keeps upper/center photo completely unobstructed) */}
        <div
          className="absolute inset-x-0 bottom-0 h-[52%] sm:h-[48%] pointer-events-none"
          style={{
            background:
              "linear-gradient(to top, rgba(16, 12, 9, 0.97) 0%, rgba(18, 14, 10, 0.84) 48%, rgba(18, 14, 10, 0.24) 80%, transparent 100%)",
          }}
          aria-hidden="true"
        />

        {/* Top Bar: Solid Live Status Pill & Duration Badge (Zero backdrop-blur) */}
        <div className="absolute top-3.5 left-3.5 right-3.5 sm:top-6 sm:left-6 sm:right-6 flex items-center justify-between gap-2.5 z-10">
          <div
            data-testid="stage-live-pill"
            className="inline-flex items-center gap-2 px-3 py-1.5 sm:px-3.5 rounded-full bg-[rgba(18,14,10,0.92)] border border-[#e2c16b]/40 text-[#F5EBDD] text-[10px] sm:text-xs font-medium tracking-[0.1em] sm:tracking-[0.12em] uppercase min-w-0"
          >
            <span className="w-2 h-2 rounded-full bg-[#e2c16b] shrink-0" />
            <span className="truncate">{activeMoment.liveStatus}</span>
          </div>

          <span className="px-2.5 py-1.5 sm:px-3 rounded-full bg-[rgba(18,14,10,0.92)] border border-[#e2c16b]/25 font-mono text-[10px] sm:text-xs text-[#e2c16b] tabular-nums shrink-0">
            {activeMoment.duration}
          </span>
        </div>

        {/* Bottom Editorial Overlay & Tactile Golden Watch Live Reel Pill Button */}
        <div className="absolute inset-x-0 bottom-0 p-4 sm:p-8 z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-6">
          <div className="space-y-1 sm:space-y-1.5 max-w-xl min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 font-mono text-[10px] sm:text-xs uppercase tracking-[0.14em] sm:tracking-[0.2em] text-[#e2c16b] min-w-0">
              <span className="whitespace-nowrap shrink-0">Moment {activeMoment.indexLabel}</span>
              <span className="text-[#e2c16b]/40 shrink-0">&middot;</span>
              <span className="text-[#D8CDC0] truncate">{activeMoment.venueSubtitle}</span>
            </div>
            <h3
              data-testid="stage-active-title"
              className="font-serif-luxury text-[28px] sm:text-4xl lg:text-[42px] text-[#F5EBDD] font-normal leading-tight"
            >
              {activeMoment.title}
            </h3>
            <p className="text-xs sm:text-sm text-[#D8CDC0] font-light leading-relaxed line-clamp-2">
              {activeMoment.description}
            </p>
          </div>

          <button
            type="button"
            onClick={handleOpenReel}
            data-testid="watch-live-reel-btn"
            className="min-h-[44px] sm:min-h-[48px] px-5 py-2.5 sm:px-6 sm:py-3 rounded-full bg-gradient-to-r from-[#f1d588] via-[#e2c16b] to-[#c89b56] text-[#14110e] font-semibold text-xs sm:text-sm uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2.5 shadow-[0_12px_32px_rgba(0,0,0,0.75)] hover:brightness-110 active:scale-[0.98] transition-all whitespace-nowrap shrink-0 self-start sm:self-end"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Watch Live Reel</span>
          </button>
        </div>
      </div>
    </div>
  );
}
