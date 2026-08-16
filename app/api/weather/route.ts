import { NextResponse } from "next/server";
import { fetchWeatherWithFallback } from "@/lib/weather";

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

  const weather = await fetchWeatherWithFallback({ lat, lng });
  return NextResponse.json(weather);
}