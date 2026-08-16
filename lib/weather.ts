export interface WeatherEndpoint {
  lat: number;
  lng: number;
}

export interface CloudBlock {
  time: string;
  clouds: number;
}

export interface WeatherResult {
  clouds: number;
  blocks: CloudBlock[];
}

const WEATHER_URL = "https://api.openweathermap.org/data/2.5/weather";
const FORECAST_URL = "https://api.openweathermap.org/data/2.5/forecast";

const DEFAULT_BLOCKS: CloudBlock[] = [
  { time: "21:00", clouds: 35 },
  { time: "00:00", clouds: 35 },
  { time: "03:00", clouds: 35 },
];

function getApiKey(): string | null {
  return process.env.OPENWEATHER_KEY ?? null;
}

async function fetchCurrentClouds({
  lat,
  lng,
}: WeatherEndpoint): Promise<number> {
  const key = getApiKey();
  const response = await fetch(
    `${WEATHER_URL}?lat=${lat}&lon=${lng}&appid=${key}&units=metric`
  );
  if (!response.ok) {
    throw new Error(`OpenWeather current responded with ${response.status}`);
  }
  const json: { clouds?: { all?: number } } = await response.json();
  return json.clouds?.all ?? 0;
}

interface ForecastEntry {
  dt?: number;
  clouds?: { all?: number };
}

function cloudOfHour(
  list: ForecastEntry[],
  targetHour: number,
  afterIndex: number
): CloudBlock {
  for (let i = afterIndex; i < list.length; i++) {
    const entry = list[i];
    const hour = new Date((entry.dt ?? 0) * 1000).getUTCHours();
    if (hour === targetHour) {
      return {
        time: `${String(targetHour).padStart(2, "0")}:00`,
        clouds: entry.clouds?.all ?? 35,
      };
    }
  }
  return {
    time: `${String(targetHour).padStart(2, "0")}:00`,
    clouds: 35,
  };
}

export async function fetchNightCloudBlocks(
  { lat, lng }: WeatherEndpoint
): Promise<CloudBlock[]> {
  const key = getApiKey();
  const response = await fetch(
    `${FORECAST_URL}?lat=${lat}&lon=${lng}&appid=${key}&units=metric`
  );
  if (!response.ok) {
    throw new Error(`OpenWeather forecast responded with ${response.status}`);
  }

  const json: { list?: ForecastEntry[] } = await response.json();
  const list = Array.isArray(json.list) ? json.list : [];

  let firstEvening = -1;
  for (let i = 0; i < list.length; i++) {
    const hour = new Date((list[i].dt ?? 0) * 1000).getUTCHours();
    if (hour === 21) {
      firstEvening = i;
      break;
    }
  }
  if (firstEvening === -1) firstEvening = 0;

  const lateEvening = cloudOfHour(list, 21, firstEvening);
  const midnight = cloudOfHour(list, 0, firstEvening);
  const earlyMorning = cloudOfHour(list, 3, firstEvening);

  return [lateEvening, midnight, earlyMorning];
}

export async function fetchWeather({
  lat,
  lng,
}: WeatherEndpoint): Promise<WeatherResult> {
  const clouds = await fetchCurrentClouds({ lat, lng });
  const blocks = await fetchNightCloudBlocks({ lat, lng });
  return { clouds, blocks };
}

export async function fetchWeatherWithFallback(
  endpoint: WeatherEndpoint
): Promise<WeatherResult> {
  if (!getApiKey()) {
    return { clouds: 35, blocks: DEFAULT_BLOCKS };
  }
  try {
    return await fetchWeather(endpoint);
  } catch {
    return { clouds: 35, blocks: DEFAULT_BLOCKS };
  }
}