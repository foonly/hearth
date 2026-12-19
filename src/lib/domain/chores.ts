import { addDays, addMonths, format, parseISO } from "date-fns";
import type { RecurrenceType } from "@/db/schema";

export interface RecurrenceRule {
  recurrenceType: RecurrenceType;
  recurrenceInterval: number;
  recurrenceDaysOfWeek?: number[] | null;
}

export type ChoreStatus = "overdue" | "today" | "upcoming" | "unscheduled";

/**
 * Computes the next due date (YYYY-MM-DD) after completing a chore on `completedOnDate`.
 * Returns `null` for non-recurring ("none") chores.
 */
export function computeNextDueDate(
  rule: RecurrenceRule,
  completedOnDate: string
): string | null {
  const interval = Math.max(1, Math.floor(rule.recurrenceInterval || 1));
  const base = parseISO(completedOnDate);

  switch (rule.recurrenceType) {
    case "none":
      return null;

    case "daily":
    case "custom_days":
      return format(addDays(base, interval), "yyyy-MM-dd");

    case "weekly": {
      const days = (rule.recurrenceDaysOfWeek ?? [])
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        .sort((a, b) => a - b);

      if (days.length === 0) {
        return format(addDays(base, 7 * interval), "yyyy-MM-dd");
      }

      const currentDow = base.getDay();
      // Find next matching weekday later in the same week
      const nextInWeek = days.find((d) => d > currentDow);
      if (nextInWeek !== undefined) {
        return format(addDays(base, nextInWeek - currentDow), "yyyy-MM-dd");
      }

      // Otherwise wrap to the first matching weekday after `interval` weeks
      const firstDay = days[0];
      const daysUntilNextWeekFirst = 7 * interval - currentDow + firstDay;
      return format(addDays(base, daysUntilNextWeekFirst), "yyyy-MM-dd");
    }

    case "monthly":
      return format(addMonths(base, interval), "yyyy-MM-dd");

    default:
      return null;
  }
}

export function classifyChoreStatus(
  nextDueDate: string | null | undefined,
  today: string
): ChoreStatus {
  if (!nextDueDate) return "unscheduled";
  if (nextDueDate < today) return "overdue";
  if (nextDueDate === today) return "today";
  return "upcoming";
}

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function formatRecurrenceLabel(rule: RecurrenceRule): string {
  const interval = Math.max(1, rule.recurrenceInterval || 1);
  switch (rule.recurrenceType) {
    case "none":
      return "One-time";
    case "daily":
      return interval === 1 ? "Daily" : `Every ${interval} days`;
    case "custom_days":
      return interval === 1 ? "Every day" : `Every ${interval} days`;
    case "weekly": {
      const days = (rule.recurrenceDaysOfWeek ?? [])
        .filter((d) => d >= 0 && d <= 6)
        .sort((a, b) => a - b);
      const dayText =
        days.length > 0 ? ` (${days.map((d) => WEEKDAY_LABELS[d]).join(", ")})` : "";
      return interval === 1
        ? `Weekly${dayText}`
        : `Every ${interval} weeks${dayText}`;
    }
    case "monthly":
      return interval === 1 ? "Monthly" : `Every ${interval} months`;
  }
}
