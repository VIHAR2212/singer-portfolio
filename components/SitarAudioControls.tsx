"use client";

import React from "react";
import { Music2 } from "lucide-react";
import type { SitarAudioStatus } from "@/lib/sitar-audio";
import type { RagaNote } from "@/lib/stage-choreography";

interface SwaraFeedbackBadgeProps {
  activeNote: RagaNote | null;
  visible: boolean;
  audioStatus: SitarAudioStatus;
}

/**
 * Subtle floating bottom-right badge that briefly displays the plucked Indian Swara name
 * (e.g., "Ga • Raga Yaman") as sitar strings are plucked via scroll or cursor hover.
 */
export function SwaraFeedbackBadge({
  activeNote,
  visible,
  audioStatus,
}: SwaraFeedbackBadgeProps) {
  return (
    <div
      data-testid="swara-feedback-badge"
      data-visible={visible && Boolean(activeNote) ? "true" : "false"}
      data-audio-status={audioStatus}
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-40 pointer-events-none transition-all duration-400 ease-out ${
        visible && activeNote
          ? "opacity-100 translate-y-0 scale-100"
          : "opacity-0 translate-y-2 scale-95"
      }`}
    >
      {activeNote && (
        <div className="flex items-center gap-2.5 px-4 py-2 rounded-full bg-[#14110e]/92 backdrop-blur-md border border-[#e2c16b]/40 shadow-[0_8px_28px_rgba(0,0,0,0.65)]">
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#e2c16b] opacity-65" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#e2c16b]" />
          </span>
          <Music2 className="w-3.5 h-3.5 text-[#e2c16b] shrink-0" />
          <span className="text-xs font-medium tracking-[0.12em] text-[#f6e8c8] whitespace-nowrap">
            <span className="text-[#e2c16b] font-semibold">{activeNote.swara}</span>
            <span className="mx-1.5 text-[#e2c16b]/55">&bull;</span>
            <span className="text-[#D8CDC0] font-normal">{activeNote.raga}</span>
          </span>
        </div>
      )}
    </div>
  );
}
