"use client";

import { useEffect, useState } from "react";
import { ratingLabel } from "@/lib/score";
import type { EnrichedSpot } from "@/lib/score";

function formatCountdown(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

function scoreColor(score: number): string {
  if (score >= 85) return "text-green-400";
  if (score >= 70) return "text-lime-300";
  if (score >= 50) return "text-yellow-300";
  return "text-red-400";
}

interface ScoreCardProps {
  spot: EnrichedSpot;
  distanceKm?: number;
  onClose: () => void;
}

export default function ScoreCard({ spot, distanceKm, onClose }: ScoreCardProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const secondsLeft =
    spot.secondsUntilStarsVisible !== null
      ? Math.max(
          0,
          spot.secondsUntilStarsVisible - Math.floor((now - spot.lastScoredAt) / 1000)
        )
      : null;

  return (
    <div className="pointer-events-auto w-full rounded-2xl border border-white/10 bg-[#13131f]/95 p-4 text-white shadow-xl backdrop-blur">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold">{spot.name}</h3>
          <p className="text-xs text-gray-400">
            {spot.lat.toFixed(4)}, {spot.lng.toFixed(4)}
          </p>
        </div>
        <p className={`text-3xl font-black ${scoreColor(spot.score)}`}>
          {spot.score}
        </p>
      </div>

      <p className="mt-2 text-sm text-gray-300">
        {ratingLabel(spot.score)} · {spot.live ? "Live" : "Predicted"} score
      </p>

      {spot.live === false && secondsLeft !== null && secondsLeft > 0 && (
        <div className="mt-2 rounded-lg bg-blue-500/15 px-3 py-2 text-sm text-blue-300">
          Stars visible in{" "}
          <span className="font-semibold text-white">
            {formatCountdown(secondsLeft)}
          </span>
        </div>
      )}

      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
        <div className="rounded-lg bg-white/5 px-2 py-2">
          <p className="text-lg font-semibold text-white">{spot.clouds}%</p>
          <p className="text-[11px] text-gray-400">Clouds</p>
        </div>
        <div className="rounded-lg bg-white/5 px-2 py-2">
          <p className="text-lg font-semibold text-white">
            {spot.moonIllumination}%
          </p>
          <p className="text-[11px] text-gray-400">Moon</p>
        </div>
        <div className="rounded-lg bg-white/5 px-2 py-2">
          <p className="text-lg font-semibold text-white">
            {spot.lightPollutionPenalty}
          </p>
          <p className="text-[11px] text-gray-400">Pollution</p>
        </div>
      </div>

      {distanceKm !== undefined && (
        <p className="mt-2 text-right text-xs text-gray-500">
          ~{Math.round(distanceKm)} km from you
        </p>
      )}

      <button
        onClick={onClose}
        className="mt-3 w-full rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-gray-200 transition-colors hover:bg-white/20"
      >
        Close
      </button>
    </div>
  );
}