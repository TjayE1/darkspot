"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import type { EnrichedSpot } from "@/lib/score";

const PIN_COLORS = ["#22c55e", "#eab308", "#a855f7", "#f97316", "#06b6d4"];
const BEST_COLOR = "#facc15";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function createSpotIcon(
  name: string,
  color: string,
  isBest: boolean
) {
  const ring = isBest
    ? "box-shadow:0 0 0 3px rgba(250,204,21,0.85),0 0 14px 4px rgba(250,204,21,0.5)"
    : "box-shadow:0 2px 8px rgba(0,0,0,0.6)";
  const scale = isBest ? 1.2 : 1;
  return L.divIcon({
    className: "",
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg) scale(${scale});background:${color};border:2px solid white;${ring}"><span style="transform:rotate(45deg);font-size:12px;line-height:1">📍</span></div><div style="position:absolute;left:50%;top:34px;transform:translateX(-50%);width:max-content;max-width:140px;text-align:center;background:rgba(0,0,0,0.8);color:white;font-size:11px;padding:2px 6px;border-radius:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escapeHtml(name)}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

interface SpotPinsProps {
  map: L.Map | null;
  spots: EnrichedSpot[];
  bestId: number | null;
  onSelect: (spot: EnrichedSpot) => void;
}

export default function SpotPins({ map, spots, bestId, onSelect }: SpotPinsProps) {
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!map) return;

    if (layerGroupRef.current) {
      layerGroupRef.current.remove();
    }

    const group = L.layerGroup().addTo(map);
    layerGroupRef.current = group;

    spots.forEach((spot, i) => {
      const isBest = spot.id === bestId;
      const marker = L.marker([spot.lat, spot.lng], {
        icon: createSpotIcon(
          spot.name,
          isBest ? BEST_COLOR : PIN_COLORS[i % PIN_COLORS.length],
          isBest
        ),
        title: spot.name,
      })
        .addTo(group)
        .bindPopup(
          `<strong>${escapeHtml(spot.name)}</strong><br/><span style="color:#555">Score ${spot.score}</span>`
        );

      marker.on("click", () => onSelect(spot));
    });

    return () => {
      if (layerGroupRef.current) {
        layerGroupRef.current.remove();
        layerGroupRef.current = null;
      }
    };
  }, [map, spots, bestId, onSelect]);

  return null;
}