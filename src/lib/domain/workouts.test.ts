import { describe, expect, it } from "vitest";
import {
  computeActivitySummary,
  computeExerciseProgression,
  estimateOneRepMax,
  getLastExercisePerformance,
} from "./workouts";

describe("workouts domain", () => {
  it("estimates 1RM using Epley formula", () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
    expect(estimateOneRepMax(80, 10)).toBeCloseTo(106.7, 1);
    expect(estimateOneRepMax(0, 10)).toBe(0);
  });

  it("computes daily/weekly points and consecutive weekly streak", () => {
    // 2026-05-14 is Thursday (week starts Mon 2026-05-11)
    const sessions = [
      // Current week: 7 pts (goal 10 -> not met yet, so streak checks prior weeks)
      { date: "2026-05-14", points: 5 },
      { date: "2026-05-12", points: 2 },
      // Last week (May 4-10): 12 pts (met)
      { date: "2026-05-09", points: 7 },
      { date: "2026-05-05", points: 5 },
      // Two weeks ago (Apr 27-May 3): 10 pts (met)
      { date: "2026-04-30", points: 10 },
      // Three weeks ago: 3 pts (not met -> stops streak)
      { date: "2026-04-22", points: 3 },
    ];

    const summary = computeActivitySummary(sessions, "2026-05-14", 3, 10);
    expect(summary.todayPoints).toBe(5);
    expect(summary.weekPoints).toBe(7);
    expect(summary.weekSessionCount).toBe(2);
    expect(summary.weeklyStreak).toBe(2);

    // If current week also hits goal, streak becomes 3
    const summaryMet = computeActivitySummary(
      [...sessions, { date: "2026-05-14", points: 3 }],
      "2026-05-14",
      3,
      10
    );
    expect(summaryMet.weekPoints).toBe(10);
    expect(summaryMet.weeklyStreak).toBe(3);
  });

  it("computes exercise progression and last performance hints", () => {
    const sets = [
      {
        sessionDate: "2026-05-01",
        exerciseName: "Bench Press",
        exerciseType: "strength" as const,
        setNumber: 1,
        reps: 8,
        weightKg: 60,
        durationSeconds: null,
        distanceKm: null,
      },
      {
        sessionDate: "2026-05-01",
        exerciseName: "Bench Press",
        exerciseType: "strength" as const,
        setNumber: 2,
        reps: 8,
        weightKg: 60,
        durationSeconds: null,
        distanceKm: null,
      },
      {
        sessionDate: "2026-05-08",
        exerciseName: "Bench Press",
        exerciseType: "strength" as const,
        setNumber: 1,
        reps: 8,
        weightKg: 65,
        durationSeconds: null,
        distanceKm: null,
      },
    ];

    const prog = computeExerciseProgression(sets, "bench press");
    expect(prog).toHaveLength(2);
    expect(prog[0].maxWeightKg).toBe(60);
    expect(prog[0].totalVolumeKg).toBe(960);
    expect(prog[1].maxWeightKg).toBe(65);
    expect(prog[1].bestEst1RmKg).toBeCloseTo(82.3, 1);

    const last = getLastExercisePerformance(sets);
    expect(last["bench press"].date).toBe("2026-05-08");
    expect(last["bench press"].sets[0].weightKg).toBe(65);
  });
});
