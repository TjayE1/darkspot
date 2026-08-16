"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import SpotPins from "@/components/SpotPins";
import ScoreCard from "@/components/ScoreCard";
import BestSpot from "@/components/BestSpot";
import Loading from "@/components/Loading";
import {
  DEFAULT_LIGHT_POLLUTION_PENALTY,
  enrichSpot,
  type EnrichedSpot,
} from "@/lib/score";
import type { Spot } from "@/data/fallbackSpots";

interface Position {
  lat: number;
  lng: number;
}

const DEFAULT_CENTER: Position = { lat: 20, lng: 0 };
const DARK_TILES_URL =
  "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png";
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

function createUserIcon() {
  return L.divIcon({
    className: "",
    html: '<div style="width:18px;height:18px;border-radius:50%;background:#3b82f6;border:3px solid white;box-shadow:0 0 10px rgba(59,130,246,0.9)"></div>',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

async function jsonFetch<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }
  return response.json() as Promise<T>;
}

function haversineKm(a: Position, b: Position): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

interface WeatherData {
  clouds: number;
  blocks: { time: string; clouds: number }[];
}

interface MoonData {
  illumination: number;
}
interface DarknessData {
  sunset: string;
  astronomicalTwilight: string;
  isNight: boolean;
  secondsUntilStarsVisible: number | null;
  source: "usno" | "fallback";
}

async function enrichOne(spot: Spot): Promise<EnrichedSpot> {
  const query = `lat=${spot.lat}&lng=${spot.lng}`;
  const [weather, moon, darkness] = await Promise.all([
    jsonFetch<WeatherData>(`/api/weather?${query}`),
    jsonFetch<MoonData>(`/api/moon?${query}`),
    jsonFetch<DarknessData>(`/api/darkness?${query}`),
  ]);

  const isNight = darkness.isNight;

  // Night mode → live score from current conditions.
  // Day mode → predicted score using tonight's first forecast block (21:00).
  const predictedClouds = weather.blocks[0]?.clouds ?? 35;
  const clouds = isNight ? weather.clouds : predictedClouds;

  return enrichSpot(spot, {
    clouds,
    moonIllumination: moon.illumination,
    lightPollutionPenalty: DEFAULT_LIGHT_POLLUTION_PENALTY,
    live: isNight,
    isNight,
    secondsUntilStarsVisible: darkness.secondsUntilStarsVisible,
  });
}

export default function MapView() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const [map, setMap] = useState<L.Map | null>(null);
  const [status, setStatus] = useState<string>("");
  const [enriched, setEnriched] = useState<EnrichedSpot[]>([]);
  const [userPosition, setUserPosition] = useState<Position | null>(null);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [selected, setSelected] = useState<EnrichedSpot | null>(null);
  const [usingFallback, setUsingFallback] = useState(false);
  const [geoDenied, setGeoDenied] = useState(false);
  const [cityInput, setCityInput] = useState("");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [DEFAULT_CENTER.lat, DEFAULT_CENTER.lng],
      zoom: 2,
      zoomControl: false,
    });
    mapRef.current = map;
    setMap(map);

    L.tileLayer(DARK_TILES_URL, {
      attribution: TILE_ATTRIBUTION,
      subdomains: "abcd",
      maxZoom: 19,
    }).addTo(map);

    return () => {
      map.remove();
      mapRef.current = null;
      userMarkerRef.current = null;
      setMap(null);
    };
  }, []);

  function flyToUser(position: Position) {
    const map = mapRef.current;
    if (!map) return;

    map.flyTo([position.lat, position.lng], 12, { duration: 1.5 });

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng([position.lat, position.lng]);
    } else {
      userMarkerRef.current = L.marker([position.lat, position.lng], {
        icon: createUserIcon(),
      })
        .addTo(map)
        .bindPopup("You are here");
    }
  }

  const loadSpots = useCallback(async (position: Position) => {
    setLoading(true);
    setUsingFallback(false);
    setStatus("");
    setSelected(null);

    let Spots: Spot[];
    let fallbackFlag = false;
    try {
      const json = await jsonFetch<{ spots: Spot[]; usingFallback?: boolean }>(
        `/api/spots?lat=${position.lat}&lng=${position.lng}`
      );
      Spots = json.spots;
      fallbackFlag = json.usingFallback === true;
      if (Spots.length === 0) throw new Error("No spots returned");
    } catch {
      const fallback: Spot[] = [
        { id: 1001, name: "Whispering Pines Nature Reserve", lat: position.lat + 0.05, lng: position.lng },
        { id: 1002, name: "Owl Hollow Forest", lat: position.lat - 0.04, lng: position.lng + 0.02 },
        { id: 1003, name: "Silver Lake State Park", lat: position.lat + 0.02, lng: position.lng - 0.06 },
        { id: 1004, name: "Emerald Ridge Woodlands", lat: position.lat - 0.06, lng: position.lng - 0.02 },
        { id: 1005, name: "North Star Meadows", lat: position.lat + 0.03, lng: position.lng + 0.05 },
      ];
      Spots = fallback;
      fallbackFlag = true;
    }

    let scored: EnrichedSpot[];
    try {
      scored = await Promise.all(Spots.map(enrichOne));
    } catch {
      scored = await Promise.all(
        Spots.map((spot) =>
          enrichSpot(spot, {
            clouds: 35,
            moonIllumination: 25,
            lightPollutionPenalty: DEFAULT_LIGHT_POLLUTION_PENALTY,
            live: true,
            isNight: true,
            secondsUntilStarsVisible: null,
          })
        )
      );
      fallbackFlag = true;
    }

    setUsingFallback(fallbackFlag);
    setEnriched(
      scored.sort((a, b) => b.score - a.score)
    );
    setLoading(false);
  }, []);

  const handleFindSpot = useCallback(() => {
    if (!navigator.geolocation) {
      setStatus("Geolocation is not supported by this browser.");
      setGeoDenied(true);
      return;
    }

    setLocating(true);
    setStatus("");
    setGeoDenied(false);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const position = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPosition(position);
        setLocating(false);
        setStatus(
          `Located at ${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}`
        );
        flyToUser(position);
        loadSpots(position);
      },
      (err) => {
        setLocating(false);
        if (err.code === 1) {
          setGeoDenied(true);
          setStatus("Location permission denied. Search for a city instead.");
        } else {
          setStatus(`Location error: ${err.message}`);
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  }, [loadSpots]);

  const handleCitySearch = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const parts = cityInput.split(",").map((s) => Number(s.trim()));
      if (parts.length === 2 && !Number.isNaN(parts[0]) && !Number.isNaN(parts[1])) {
        const position = { lat: parts[0], lng: parts[1] };
        setUserPosition(position);
        setStatus(
          `Searching around ${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}`
        );
        flyToUser(position);
        loadSpots(position);
      } else {
        setStatus('Enter coordinates as &quot;lat, lng&quot; (e.g. -1.29, 36.82).');
      }
    },
    [cityInput, loadSpots]
  );

  const bestSpot = useMemo(
    () => (enriched.length > 0 ? enriched[0] : null),
    [enriched]
  );

  const selectedDistance = useMemo(() => {
    if (!selected || !userPosition) return undefined;
    return haversineKm(userPosition, selected);
  }, [selected, userPosition]);

  const handleSelect = useCallback((spot: EnrichedSpot) => {
    const map = mapRef.current;
    if (map) map.flyTo([spot.lat, spot.lng], 13, { duration: 0.8 });
    setSelected(spot);
  }, []);

  const showingManualSearch = geoDenied || status.includes("not supported");

  return (
    <div className="relative flex h-full w-full flex-col lg:flex-row">
      <div className="relative h-64 w-full flex-1 lg:h-full">
        <div ref={containerRef} className="h-full w-full" />
        <SpotPins
          map={map}
          spots={enriched}
          bestId={bestSpot?.id ?? null}
          onSelect={handleSelect}
        />

        <button
          onClick={handleFindSpot}
          disabled={locating}
          className="absolute right-3 top-3 z-[1000] rounded-full bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-blue-500 disabled:opacity-60"
        >
          {locating ? "Locating…" : "Find my spot"}
        </button>

        {showingManualSearch && (
          <form
            onSubmit={handleCitySearch}
            className="pointer-events-auto absolute left-3 top-14 z-[1000] w-[220px] rounded-xl border border-white/10 bg-black/80 p-3 backdrop-blur"
          >
            <p className="mb-2 text-xs text-gray-300">
              No location? Enter &quot;lat, lng&quot;:
            </p>
            <input
              value={cityInput}
              onChange={(e) => setCityInput(e.target.value)}
              placeholder="-1.29, 36.82"
              className="mb-2 w-full rounded-lg bg-white/10 px-3 py-2 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="w-full rounded-full bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
            >
              Search
            </button>
          </form>
        )}

        {status && !loading && !showingManualSearch && (
          <div className="absolute left-3 top-3 z-[1000] max-w-[240px] rounded-lg bg-black/70 px-3 py-2 text-xs text-white backdrop-blur">
            {status}
          </div>
        )}

        {usingFallback && enriched.length > 0 && (
          <div className="absolute bottom-3 left-3 z-[1000] max-w-[260px] rounded-lg bg-amber-500/20 px-3 py-2 text-xs text-amber-200 backdrop-blur">
            Live mapping service is down — showing fallback locations.
          </div>
        )}
      </div>

      {/* Panel: stacks below map on mobile, sits right on desktop */}
      <div className="flex w-full flex-col gap-3 border-t border-white/10 bg-[#0a0a12] p-3 lg:w-80 lg:border-l lg:border-t-0">
        {loading ? (
          <Loading label="Finding the best night sky…" />
        ) : enriched.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-gray-400">
            Press <span className="font-semibold text-blue-400">Find my spot</span>{" "}
            to discover stargazing locations near you.
          </p>
        ) : (
          <>
            {bestSpot && <BestSpot spot={bestSpot} onSelect={handleSelect} />}
            <div className="max-h-[40vh] overflow-y-auto lg:max-h-none">
              {enriched.map((spot) => (
                <button
                  key={spot.id}
                  onClick={() => handleSelect(spot)}
                  className={`mb-2 flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-sm transition-colors ${
                    selected?.id === spot.id
                      ? "border-blue-500 bg-blue-500/10"
                      : "border-white/10 bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <span className="min-w-0 truncate pr-2 text-white">
                    {spot.name}
                  </span>
                  <span className="shrink-0 text-xs text-gray-400">
                    Score {spot.score}
                  </span>
                </button>
              ))}
            </div>
            {selected && (
              <ScoreCard
                spot={selected}
                distanceKm={selectedDistance}
                onClose={() => setSelected(null)}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}