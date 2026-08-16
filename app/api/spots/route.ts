import { NextResponse } from "next/server";
import {
  fetchSpotsFromOverpass,
  type OverpassResult,
} from "@/lib/overpass";
import { FALLBACK_SPOTS } from "@/data/fallbackSpots";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const latParam = url.searchParams.get("lat");
  const lngParam = url.searchParams.get("lng");

  if (latParam === null || lngParam === null) {
    return NextResponse.json(
      { error: "lat and lng query params are required" },
      { status: 400 }
    );
  }

  const lat = Number(latParam);
  const lng = Number(lngParam);
  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    return NextResponse.json(
      { error: "lat and lng must be valid numbers" },
      { status: 400 }
    );
  }

  let spots: OverpassResult[];
  let usingFallback: boolean = false;
  try {
    spots = await fetchSpotsFromOverpass({ lat, lng });
  } catch {
    spots = FALLBACK_SPOTS;
    usingFallback = true;
  }

  if (spots.length === 0) {
    spots = FALLBACK_SPOTS;
    usingFallback = true;
  }

  return NextResponse.json({ spots, usingFallback });
}