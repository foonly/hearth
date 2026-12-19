import { describe, expect, it } from "vitest";
import {
  kgToLbs,
  lbsToKg,
  cmToInches,
  inchesToCm,
  toDisplayWeight,
  fromDisplayWeight,
  formatWeight,
  formatWeightDelta,
} from "./units";

describe("units domain", () => {
  it("converts kg <-> lbs accurately", () => {
    const lbs = kgToLbs(80);
    expect(lbs).toBeCloseTo(176.37, 2);
    expect(lbsToKg(lbs)).toBeCloseTo(80, 5);
  });

  it("converts cm <-> inches accurately", () => {
    const inches = cmToInches(100);
    expect(inches).toBeCloseTo(39.37, 2);
    expect(inchesToCm(inches)).toBeCloseTo(100, 5);
  });

  it("formats display weights and deltas", () => {
    expect(toDisplayWeight(75.24, "kg")).toBe(75.2);
    expect(formatWeight(75.24, "kg")).toBe("75.2 kg");
    expect(formatWeight(75, "lbs")).toBe("165.3 lbs");
    expect(formatWeightDelta(-1.5, "kg")).toBe("-1.5 kg");
    expect(formatWeightDelta(0.8, "kg")).toBe("+0.8 kg");
  });

  it("round-trips fromDisplayWeight", () => {
    const kg = fromDisplayWeight(180, "lbs");
    expect(toDisplayWeight(kg, "lbs")).toBe(180);
  });
});
