"use client";

import { ratingLabel } from "@/lib/score";
import type { EnrichedSpot } from "@/lib/score";

function mapsUrl(spot: { lat: number; lng: number }): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}`;
}

interface BestSpotProps {
  spot: EnrichedSpot;
  onSelect: (spot: EnrichedSpot) => void;
}

export default function BestSpot({ spot, onSelect }: BestSpotProps) {
  return (
    <div className="pointer-events-auto flex w-full items-center gap-3 rounded-2xl border border-emerald-400/30 bg-[#0e1a13]/95 p-3 text-white shadow-xl backdrop-blur">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-2xl">
        🌌
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{spot.name}</p>
        <p className="text-xs text-emerald-300">
          Score {spot.score} · Best tonight ({ratingLabel(spot.score)})
        </p>
      </div>
      <div className="flex shrink-0 flex-col gap-1.5">
        <a
          href={mapsUrl(spot)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-400"
        >
          Take Me There
        </a>
        <button
          onClick={() => onSelect(spot)}
          className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-gray-200 transition-colors hover:bg-white/20"
        >
          Details
        </button>
      </div>
    </div>
  );
}