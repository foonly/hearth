import { describe, expect, it } from "vitest";
import {
  filterAndSortPinboardNotes,
  formatNoteForClipboard,
  getChecklistProgress,
  resetChecklistItems,
  toggleChecklistItem,
} from "./pinboard";

describe("pinboard domain", () => {
  it("toggles, counts, and resets checklist items", () => {
    const items = [
      { id: "1", text: "Lock back door", checked: false },
      { id: "2", text: "Turn off lights", checked: true },
    ];

    expect(getChecklistProgress(items)).toEqual({ completed: 1, total: 2 });

    const toggled = toggleChecklistItem(items, "1");
    expect(toggled[0].checked).toBe(true);
    expect(getChecklistProgress(toggled)).toEqual({ completed: 2, total: 2 });

    const reset = resetChecklistItems(toggled);
    expect(getChecklistProgress(reset)).toEqual({ completed: 0, total: 2 });
  });

  it("formats notes and checklists for clipboard", () => {
    expect(
      formatNoteForClipboard({
        title: "Wi-Fi",
        noteType: "note",
        content: "SSID: HearthNet\nPass: warmfire123",
        checklistItems: [],
      })
    ).toBe("Wi-Fi\nSSID: HearthNet\nPass: warmfire123");

    expect(
      formatNoteForClipboard({
        title: "Packing",
        noteType: "checklist",
        content: null,
        checklistItems: [
          { id: "1", text: "Passports", checked: true },
          { id: "2", text: "Chargers", checked: false },
        ],
      })
    ).toBe("Packing\n- [x] Passports\n- [ ] Chargers");
  });

  it("filters by query/category and sorts pinned notes first", () => {
    const notes = [
      {
        id: "a",
        title: "Vet Phone",
        noteType: "note" as const,
        content: "555-0199",
        checklistItems: [],
        category: "pets" as const,
        isPinned: false,
        updatedAt: "2026-05-12T10:00:00Z",
      },
      {
        id: "b",
        title: "Wi-Fi Password",
        noteType: "note" as const,
        content: "guest-network",
        checklistItems: [],
        category: "house" as const,
        isPinned: true,
        updatedAt: "2026-05-10T10:00:00Z",
      },
      {
        id: "c",
        title: "Cabin Packing",
        noteType: "checklist" as const,
        content: null,
        checklistItems: [{ id: "1", text: "Dog food", checked: false }],
        category: "travel" as const,
        isPinned: false,
        updatedAt: "2026-05-11T10:00:00Z",
      },
    ];

    const sortedAll = filterAndSortPinboardNotes(notes, {});
    expect(sortedAll.map((n) => n.id)).toEqual(["b", "a", "c"]);

    const searchChecklist = filterAndSortPinboardNotes(notes, {
      query: "dog food",
    });
    expect(searchChecklist.map((n) => n.id)).toEqual(["c"]);

    const byCategory = filterAndSortPinboardNotes(notes, { category: "pets" });
    expect(byCategory.map((n) => n.id)).toEqual(["a"]);
  });
});
