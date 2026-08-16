export interface Spot {
  id: number;
  name: string;
  lat: number;
  lng: number;
}

export const FALLBACK_SPOTS: Spot[] = [
  {
    id: 1001,
    name: "Uhuru Gardens National Monument",
    lat: -1.3206,
    lng: 36.8177,
  },
  {
    id: 1002,
    name: "Karura Forest Reserve",
    lat: -1.245,
    lng: 36.837,
  },
  {
    id: 1003,
    name: "Ngong Road Forest Reserve",
    lat: -1.321,
    lng: 36.771,
  },
  {
    id: 1004,
    name: "Oloolua Nature Trail",
    lat: -1.344,
    lng: 36.731,
  },
  {
    id: 1005,
    name: "Rowallan Campsite",
    lat: -1.289,
    lng: 36.963,
  },
];