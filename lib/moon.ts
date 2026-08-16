export interface MoonEndpoint {
  lat: number;
  lng: number;
}

export interface MoonResult {
  illumination: number;
}

const USNO_URL = "https://aa.usno.navy.mil/api/rstt/oneday";

export function todayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

function parseIllumination(json: Record<string, unknown>): number {
  const props = json.properties as Record<string, unknown> | undefined;
  const data = props?.data as Record<string, unknown> | undefined;
  const frac = data?.fracillum ?? json.fracillum;
  if (typeof frac === "string" && frac.trim().endsWith("%")) {
    return Number(frac.replace("%", "").trim());
  }
  if (typeof frac === "number") {
    return frac;
  }
  const moonArr = data?.moon;
  if (Array.isArray(moonArr) && moonArr[0]) {
    const first = moonArr[0] as Record<string, unknown>;
    const illum = Number(first.illumination);
    if (!Number.isNaN(illum)) {
      return illum;
    }
  }
  throw new Error("USNO response missing illumination");
}

export async function fetchMoonIllumination({
  lat,
  lng,
}: MoonEndpoint): Promise<MoonResult> {
  const date = todayIso();
  const response = await fetch(
    `${USNO_URL}?date=${date}&coords=${lat},${lng}&tz=-0`
  );
  if (!response.ok) {
    throw new Error(`USNO responded with ${response.status}`);
  }
  const json: Record<string, unknown> = await response.json();
  return { illumination: parseIllumination(json) };
}

export async function fetchMoonWithFallback(
  endpoint: MoonEndpoint
): Promise<MoonResult> {
  try {
    return await fetchMoonIllumination(endpoint);
  } catch {
    return { illumination: 25 };
  }
}