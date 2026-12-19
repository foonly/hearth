import { describe, expect, it } from "vitest";
import {
  classifyChoreStatus,
  computeNextDueDate,
  formatRecurrenceLabel,
} from "./chores";

describe("chores domain", () => {
  it("returns null for non-recurring chores", () => {
    expect(
      computeNextDueDate(
        { recurrenceType: "none", recurrenceInterval: 1 },
        "2026-05-10"
      )
    ).toBeNull();
  });

  it("advances daily and custom_days chores by interval", () => {
    expect(
      computeNextDueDate(
        { recurrenceType: "daily", recurrenceInterval: 1 },
        "2026-05-10"
      )
    ).toBe("2026-05-11");

    expect(
      computeNextDueDate(
        { recurrenceType: "custom_days", recurrenceInterval: 3 },
        "2026-05-10"
      )
    ).toBe("2026-05-13");
  });

  it("advances weekly chores without specific weekdays", () => {
    expect(
      computeNextDueDate(
        { recurrenceType: "weekly", recurrenceInterval: 2 },
        "2026-05-10"
      )
    ).toBe("2026-05-24");
  });

  it("advances weekly chores with specific weekdays (Mon/Wed/Fri)", () => {
    // 2026-05-11 is Monday (1)
    expect(
      computeNextDueDate(
        {
          recurrenceType: "weekly",
          recurrenceInterval: 1,
          recurrenceDaysOfWeek: [1, 3, 5],
        },
        "2026-05-11"
      )
    ).toBe("2026-05-13"); // Wednesday

    // 2026-05-15 is Friday (5) -> wraps to Monday 2026-05-18
    expect(
      computeNextDueDate(
        {
          recurrenceType: "weekly",
          recurrenceInterval: 1,
          recurrenceDaysOfWeek: [1, 3, 5],
        },
        "2026-05-15"
      )
    ).toBe("2026-05-18");
  });

  it("clamps monthly end-of-month dates cleanly", () => {
    expect(
      computeNextDueDate(
        { recurrenceType: "monthly", recurrenceInterval: 1 },
        "2026-01-31"
      )
    ).toBe("2026-02-28");
  });

  it("classifies chore statuses accurately", () => {
    expect(classifyChoreStatus("2026-05-09", "2026-05-10")).toBe("overdue");
    expect(classifyChoreStatus("2026-05-10", "2026-05-10")).toBe("today");
    expect(classifyChoreStatus("2026-05-11", "2026-05-10")).toBe("upcoming");
    expect(classifyChoreStatus(null, "2026-05-10")).toBe("unscheduled");
  });

  it("formats readable recurrence labels", () => {
    expect(
      formatRecurrenceLabel({
        recurrenceType: "weekly",
        recurrenceInterval: 1,
        recurrenceDaysOfWeek: [1, 4],
      })
    ).toBe("Weekly (Mon, Thu)");
  });
});
