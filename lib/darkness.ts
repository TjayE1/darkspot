export interface DarknessEndpoint {
  lat: number;
  lng: number;
}

export interface SunTimes {
  sunset: Date;
  astronomicalTwilight: Date;
}

export interface DarknessResult {
  sunset: string;
  astronomicalTwilight: string;
  isNight: boolean;
  secondsUntilStarsVisible: number | null;
  source: "usno" | "fallback";
}

const USNO_URL = "https://aa.usno.navy.mil/api/rstt/oneday";

const FALLBACK_SUNSET_HOUR = 18;
const FALLBACK_CIVIL_MINUTES = 40;
const ASTRO_FACTOR = 3;

function toUtcDateToday(hour: number, minute: number, now: Date): Date {
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      hour,
      minute,
      0,
      0
    )
  );
}

function timeToMinutes(time: string): number {
  return time.split(":").slice(0, 2).map(Number).reduce(
    (acc, part, i) => acc + part * (i === 0 ? 60 : 1),
    0
  );
}

function minutesToDate(minutes: number, now: Date): Date {
  const clamped = ((minutes % 1440) + 1440) % 1440;
  const hour = Math.floor(clamped / 60);
  const minute = clamped % 60;
  return toUtcDateToday(hour, minute, now);
}

function findSundataTime(
  sundata: Array<{ phen?: string; time?: string | null }>,
  phenNames: string[]
): string | null {
  for (const entry of sundata) {
    if (entry.phen && phenNames.includes(entry.phen)) {
      return entry.time ?? null;
    }
  }
  return null;
}

export function deriveAstronomicalTwilight(
  sunsetMinutes: number,
  civilEndMinutes: number,
  factor = ASTRO_FACTOR
): number {
  const delta = civilEndMinutes - sunsetMinutes;
  return sunsetMinutes + delta * factor;
}

function fetchFromUSNO(
  { lat, lng }: DarknessEndpoint,
  now: Date,
  signal: AbortSignal
): Promise<{ sunset: Date; astronomicalTwilight: Date }> {
  const date = now.toISOString().slice(0, 10);
  return fetch(`${USNO_URL}?date=${date}&coords=${lat},${lng}&tz=-0`, {
    signal,
  })
    .then((response) => {
      if (!response.ok) {
        throw new Error(`USNO responded with ${response.status}`);
      }
      return response.json() as Promise<{
        properties?: {
          data?: {
            sundata?: Array<{ phen?: string; time?: string | null }>;
          };
        };
      }>;
    })
    .then((json) => {
      const sundata = json?.properties?.data?.sundata ?? [];
      const sunsetStr = findSundataTime(sundata, ["Set", "S", "Sunset"]);
      const civilEndStr = findSundataTime(sundata, [
        "End Civil Twilight",
        "EC",
        "End civil twilight",
      ]);
      if (!sunsetStr) {
        throw new Error("USNO response missing sunset");
      }

      const sunsetMinutes = timeToMinutes(sunsetStr);
      const civilEndMinutes = civilEndStr
        ? timeToMinutes(civilEndStr)
        : sunsetMinutes + FALLBACK_CIVIL_MINUTES;
      const astroMinutes = deriveAstronomicalTwilight(
        sunsetMinutes,
        civilEndMinutes
      );

      return {
        sunset: minutesToDate(sunsetMinutes, now),
        astronomicalTwilight: minutesToDate(astroMinutes, now),
      };
    });
}

function fallbackSunTimes(now: Date): { sunset: Date; astronomicalTwilight: Date } {
  const sunset = toUtcDateToday(FALLBACK_SUNSET_HOUR, 0, now);
  const astro = new Date(
    sunset.getTime() +
      (FALLBACK_CIVIL_MINUTES * ASTRO_FACTOR + FALLBACK_CIVIL_MINUTES) *
        60 *
        1000
  );
  return { sunset, astronomicalTwilight: astro };
}

function evaluate(
  endpoint: DarknessEndpoint,
  now: Date,
  times: { sunset: Date; astronomicalTwilight: Date },
  source: "usno" | "fallback"
): DarknessResult {
  const { sunset, astronomicalTwilight } = times;
  const isNight = now >= sunset;

  // If currently night and stars are already visible, no countdown needed.
  let secondsUntilStarsVisible: number | null = null;
  if (now < astronomicalTwilight) {
    secondsUntilStarsVisible = Math.max(
      0,
      Math.round((astronomicalTwilight.getTime() - now.getTime()) / 1000)
    );
  }

  void endpoint;
  return {
    sunset: sunset.toISOString(),
    astronomicalTwilight: astronomicalTwilight.toISOString(),
    isNight,
    secondsUntilStarsVisible,
    source,
  };
}

export async function computeDarkness(
  endpoint: DarknessEndpoint,
  now = new Date()
): Promise<DarknessResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const times = await fetchFromUSNO(endpoint, now, controller.signal);
    clearTimeout(timeout);
    return evaluate(endpoint, now, times, "usno");
  } catch {
    clearTimeout(timeout);
    return evaluate(endpoint, now, fallbackSunTimes(now), "fallback");
  }
}