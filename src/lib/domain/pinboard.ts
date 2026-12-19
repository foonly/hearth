import type {
  PinboardCategory,
  PinboardChecklistItem,
  PinboardNoteType,
} from "@/db/schema";

export interface PinboardNoteLike {
  id: string;
  title: string;
  noteType: PinboardNoteType;
  content: string | null;
  checklistItems: PinboardChecklistItem[];
  category: PinboardCategory;
  isPinned: boolean;
  updatedAt: string;
}

export function toggleChecklistItem(
  items: PinboardChecklistItem[],
  itemId: string
): PinboardChecklistItem[] {
  return items.map((item) =>
    item.id === itemId ? { ...item, checked: !item.checked } : item
  );
}

export function resetChecklistItems(
  items: PinboardChecklistItem[]
): PinboardChecklistItem[] {
  return items.map((item) => ({ ...item, checked: false }));
}

export function getChecklistProgress(items: PinboardChecklistItem[]): {
  completed: number;
  total: number;
} {
  const total = items.length;
  const completed = items.filter((item) => item.checked).length;
  return { completed, total };
}

export function formatNoteForClipboard(note: {
  title: string;
  noteType: PinboardNoteType;
  content: string | null;
  checklistItems: PinboardChecklistItem[];
}): string {
  if (note.noteType === "checklist") {
    const lines = note.checklistItems.map(
      (item) => `- [${item.checked ? "x" : " "}] ${item.text}`
    );
    return lines.length > 0 ? `${note.title}\n${lines.join("\n")}` : note.title;
  }

  const body = note.content?.trim();
  return body ? `${note.title}\n${body}` : note.title;
}

export function filterAndSortPinboardNotes<T extends PinboardNoteLike>(
  notes: T[],
  options: {
    query?: string;
    category?: PinboardCategory | "all";
  }
): T[] {
  const q = options.query?.trim().toLowerCase() ?? "";
  const category = options.category ?? "all";

  return notes
    .filter((note) => {
      if (category !== "all" && note.category !== category) return false;
      if (!q) return true;
      if (note.title.toLowerCase().includes(q)) return true;
      if ((note.content ?? "").toLowerCase().includes(q)) return true;
      if (
        note.checklistItems.some((item) => item.text.toLowerCase().includes(q))
      ) {
        return true;
      }
      return false;
    })
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}
