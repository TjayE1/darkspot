import type { Spot } from "@/data/fallbackSpots";

export interface ScoreParams {
  clouds: number;
  moonIllumination: number;
  lightPollutionPenalty: number;
}

export const DEFAULT_LIGHT_POLLUTION_PENALTY = 10;

export function score({
  clouds,
  moonIllumination,
  lightPollutionPenalty,
}: ScoreParams): number {
  const raw =
    100 - clouds - moonIllumination * 0.5 - lightPollutionPenalty;
  return Math.max(0, Math.min(100, Math.floor(raw)));
}

export function ratingLabel(score: number): string {
  if (score >= 85) return "Excellent";
  if (score >= 70) return "Great";
  if (score >= 50) return "Fair";
  return "Poor";
}

export interface EnrichedSpot extends Spot {
  score: number;
  clouds: number;
  moonIllumination: number;
  lightPollutionPenalty: number;
  live: boolean;
  isNight: boolean;
  secondsUntilStarsVisible: number | null;
  lastScoredAt: number;
}

export function enrichSpot(
  spot: Spot,
  input: {
    clouds: number;
    moonIllumination: number;
    lightPollutionPenalty?: number;
    live: boolean;
    isNight: boolean;
    secondsUntilStarsVisible: number | null;
  }
): EnrichedSpot {
  const lightPollutionPenalty =
    input.lightPollutionPenalty ?? DEFAULT_LIGHT_POLLUTION_PENALTY;
  return {
    ...spot,
    score: score({
      clouds: input.clouds,
      moonIllumination: input.moonIllumination,
      lightPollutionPenalty,
    }),
    clouds: input.clouds,
    moonIllumination: input.moonIllumination,
    lightPollutionPenalty,
    live: input.live,
    isNight: input.isNight,
    secondsUntilStarsVisible: input.secondsUntilStarsVisible,
    lastScoredAt: Date.now(),
  };
}