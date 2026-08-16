export interface OverpassResult {
  id: number;
  name: string;
  lat: number;
  lng: number;
  distance?: number;
}

export interface OverpassEndpoint {
  lat: number;
  lng: number;
}

const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const RADIUS_METERS = 50000;

export function buildOverpassQuery({ lat, lng }: OverpassEndpoint): string {
  return `
[out:json][timeout:10];
(
  nwr(around:${RADIUS_METERS},${lat},${lng})[leisure=park];
  nwr(around:${RADIUS_METERS},${lat},${lng})[natural=wood];
  nwr(around:${RADIUS_METERS},${lat},${lng})[boundary=national_park];
);
out center 25;
`;
}

function elementToResult(
  element: {
    type: string;
    id: number;
    tags?: Record<string, string>;
    lat?: number;
    lon?: number;
    center?: { lat: number; lon: number };
  },
  endpoint: OverpassEndpoint
): OverpassResult | null {
  const name = element.tags?.name;
  if (!name) return null;

  const lat = element.center?.lat ?? element.lat;
  const lng = element.center?.lon ?? element.lon;
  if (lat === undefined || lng === undefined) return null;

  const dLat = lat - endpoint.lat;
  const dLng = lng - endpoint.lng;
  const distance = Math.sqrt(dLat * dLat + dLng * dLng);

  return {
    id: element.id,
    name,
    lat,
    lng,
    distance,
  };
}

function distanceComparator(a: OverpassResult, b: OverpassResult) {
  return (a.distance ?? 0) - (b.distance ?? 0);
}

export async function fetchSpotsFromOverpass(
  endpoint: OverpassEndpoint
): Promise<OverpassResult[]> {
  const data = buildOverpassQuery(endpoint);

  const response = await fetch(OVERPASS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "DarkSpot/1.0 (stargazing spot finder)",
    },
    body: new URLSearchParams({ data }).toString(),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Overpass API responded with ${response.status}`);
  }

  const json: { elements?: unknown[] } = await response.json();
  const elements = Array.isArray(json.elements) ? json.elements : [];

  return elements
    .map((el) => elementToResult(el as never, endpoint))
    .filter((r): r is OverpassResult => r !== null)
    .sort(distanceComparator)
    .slice(0, 5)
    .map((spot) => ({
      id: spot.id,
      name: spot.name,
      lat: spot.lat,
      lng: spot.lng,
    }));
}