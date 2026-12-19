import { differenceInCalendarDays, parseISO } from "date-fns";

export interface WeightPoint {
  date: string; // YYYY-MM-DD
  weightKg: number;
}

export interface WeightTrendPoint extends WeightPoint {
  movingAverageKg: number;
}

export interface WeightStats {
  latestWeightKg: number | null;
  latestMovingAvgKg: number | null;
  change7dKg: number | null;
  change30dKg: number | null;
  distanceToGoalKg: number | null;
}

/**
 * Computes a calendar-day rolling moving average (default 7 days: [date - 6d, date]).
 * Handles missing weigh-in days by averaging all entries that fall inside the calendar window.
 */
export function computeMovingAverage(
  entries: WeightPoint[],
  windowDays = 7
): WeightTrendPoint[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  const parsed = sorted.map((e) => ({ ...e, parsedDate: parseISO(e.date) }));

  return parsed.map((current, idx) => {
    let sum = 0;
    let count = 0;
    for (let j = idx; j >= 0; j--) {
      const diff = differenceInCalendarDays(
        current.parsedDate,
        parsed[j].parsedDate
      );
      if (diff >= windowDays) break;
      sum += parsed[j].weightKg;
      count += 1;
    }

    return {
      date: current.date,
      weightKg: current.weightKg,
      movingAverageKg: Math.round((sum / count) * 100) / 100,
    };
  });
}

function findBaselineEntry(
  sorted: WeightTrendPoint[],
  daysBack: number
): WeightTrendPoint | null {
  if (sorted.length < 2) return null;
  const latest = sorted[sorted.length - 1];
  const latestDate = parseISO(latest.date);

  // Pick the entry closest to `daysBack` days ago (at least 1 day older)
  let best: WeightTrendPoint | null = null;
  let bestDiffFromTarget = Infinity;

  for (let i = sorted.length - 2; i >= 0; i--) {
    const candidate = sorted[i];
    const age = differenceInCalendarDays(latestDate, parseISO(candidate.date));
    if (age <= 0) continue;
    const dist = Math.abs(age - daysBack);
    if (age <= daysBack + 3 && dist < bestDiffFromTarget) {
      best = candidate;
      bestDiffFromTarget = dist;
    }
  }

  return best;
}

export function computeWeightStats(
  entries: WeightPoint[],
  goalWeightKg: number | null | undefined
): WeightStats {
  if (entries.length === 0) {
    return {
      latestWeightKg: null,
      latestMovingAvgKg: null,
      change7dKg: null,
      change30dKg: null,
      distanceToGoalKg: null,
    };
  }

  const trend = computeMovingAverage(entries, 7);
  const latest = trend[trend.length - 1];
  const base7 = findBaselineEntry(trend, 7);
  const base30 = findBaselineEntry(trend, 30);

  return {
    latestWeightKg: latest.weightKg,
    latestMovingAvgKg: latest.movingAverageKg,
    change7dKg: base7
      ? Math.round((latest.movingAverageKg - base7.movingAverageKg) * 100) / 100
      : null,
    change30dKg: base30
      ? Math.round((latest.movingAverageKg - base30.movingAverageKg) * 100) /
        100
      : null,
    distanceToGoalKg:
      goalWeightKg != null
        ? Math.round((latest.weightKg - goalWeightKg) * 100) / 100
        : null,
  };
}
