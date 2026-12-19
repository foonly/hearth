import { describe, expect, it } from "vitest";
import { computeMovingAverage, computeWeightStats } from "./weight";

describe("weight domain", () => {
  it("computes 7-day rolling moving average across consecutive days", () => {
    const data = [
      { date: "2026-05-01", weightKg: 80.0 },
      { date: "2026-05-02", weightKg: 79.6 },
      { date: "2026-05-03", weightKg: 79.8 },
      { date: "2026-05-08", weightKg: 79.0 }, // 7 days after May 1 -> excludes May 1
    ];

    const trend = computeMovingAverage(data, 7);
    expect(trend[0].movingAverageKg).toBe(80.0);
    expect(trend[1].movingAverageKg).toBe(79.8);
    expect(trend[2].movingAverageKg).toBe(79.8);
    // Window for May 8 is May 2..May 8: (79.6 + 79.8 + 79.0) / 3 = 79.47
    expect(trend[3].movingAverageKg).toBe(79.47);
  });

  it("handles unsorted entries and computes stats with goal", () => {
    const data = [
      { date: "2026-05-08", weightKg: 78.5 },
      { date: "2026-05-01", weightKg: 80.0 },
    ];

    const stats = computeWeightStats(data, 75.0);
    expect(stats.latestWeightKg).toBe(78.5);
    expect(stats.change7dKg).toBe(-1.5);
    expect(stats.distanceToGoalKg).toBe(3.5);
  });

  it("returns nulls for empty data", () => {
    const stats = computeWeightStats([], 75);
    expect(stats.latestWeightKg).toBeNull();
    expect(stats.distanceToGoalKg).toBeNull();
  });
});
