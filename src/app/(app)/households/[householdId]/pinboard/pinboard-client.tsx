"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckSquare,
  Copy,
  ListChecks,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Square,
  StickyNote,
  SunMedium,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  createPinboardNoteAction,
  deletePinboardNoteAction,
  resetChecklistAction,
  toggleChecklistItemAction,
  togglePinboardDashboardAction,
  togglePinboardPinAction,
  updatePinboardNoteAction,
} from "@/actions/pinboard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type {
  PinboardCategory,
  PinboardChecklistItem,
  PinboardColor,
  PinboardNoteType,
} from "@/db/schema";
import {
  filterAndSortPinboardNotes,
  formatNoteForClipboard,
  getChecklistProgress,
} from "@/lib/domain/pinboard";
import { cn } from "@/lib/utils";

export interface PinboardNoteRecord {
  id: string;
  title: string;
  noteType: PinboardNoteType;
  content: string | null;
  checklistItems: PinboardChecklistItem[];
  category: PinboardCategory;
  color: PinboardColor;
  isPinned: boolean;
  showOnDashboard: boolean;
  updatedByName: string | null;
  updatedAt: string;
}

const CATEGORIES: Array<{ value: PinboardCategory | "all"; label: string }> = [
  { value: "all", label: "All" },
  { value: "house", label: "House" },
  { value: "emergency", label: "Emergency" },
  { value: "pets", label: "Pets" },
  { value: "travel", label: "Travel" },
  { value: "school", label: "School" },
  { value: "general", label: "General" },
];

const COLOR_STYLES: Record<
  PinboardColor,
  { card: string; swatch: string; label: string }
> = {
  default: {
    card: "bg-card border-border",
    swatch: "bg-card border-border",
    label: "Default",
  },
  amber: {
    card: "bg-amber-50/80 border-amber-200/80 dark:bg-amber-950/30 dark:border-amber-800/60",
    swatch: "bg-amber-300 border-amber-400",
    label: "Amber",
  },
  emerald: {
    card: "bg-emerald-50/80 border-emerald-200/80 dark:bg-emerald-950/30 dark:border-emerald-800/60",
    swatch: "bg-emerald-300 border-emerald-400",
    label: "Emerald",
  },
  sky: {
    card: "bg-sky-50/80 border-sky-200/80 dark:bg-sky-950/30 dark:border-sky-800/60",
    swatch: "bg-sky-300 border-sky-400",
    label: "Sky",
  },
  rose: {
    card: "bg-rose-50/80 border-rose-200/80 dark:bg-rose-950/30 dark:border-rose-800/60",
    swatch: "bg-rose-300 border-rose-400",
    label: "Rose",
  },
  violet: {
    card: "bg-violet-50/80 border-violet-200/80 dark:bg-violet-950/30 dark:border-violet-800/60",
    swatch: "bg-violet-300 border-violet-400",
    label: "Violet",
  },
};

export function PinboardClient({
  householdId,
  householdName,
  notes,
}: {
  householdId: string;
  householdName: string;
  notes: PinboardNoteRecord[];
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState<
    PinboardCategory | "all"
  >("all");

  // Modal state
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingNote, setEditingNote] =
    React.useState<PinboardNoteRecord | null>(null);
  const [title, setTitle] = React.useState("");
  const [noteType, setNoteType] = React.useState<PinboardNoteType>("note");
  const [content, setContent] = React.useState("");
  const [checklistItems, setChecklistItems] = React.useState<
    PinboardChecklistItem[]
  >([]);
  const [newItemText, setNewItemText] = React.useState("");
  const [category, setCategory] = React.useState<PinboardCategory>("general");
  const [color, setColor] = React.useState<PinboardColor>("default");
  const [isPinned, setIsPinned] = React.useState(false);
  const [showOnDashboard, setShowOnDashboard] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const filtered = React.useMemo(
    () =>
      filterAndSortPinboardNotes(notes, {
        query,
        category: categoryFilter,
      }),
    [notes, query, categoryFilter]
  );

  const pinnedNotes = filtered.filter((n) => n.isPinned);
  const otherNotes = filtered.filter((n) => !n.isPinned);

  function openCreate(initialType: PinboardNoteType) {
    setEditingNote(null);
    setTitle("");
    setNoteType(initialType);
    setContent("");
    setChecklistItems([]);
    setNewItemText("");
    setCategory("general");
    setColor("default");
    setIsPinned(false);
    setShowOnDashboard(false);
    setModalOpen(true);
  }

  function openEdit(note: PinboardNoteRecord) {
    setEditingNote(note);
    setTitle(note.title);
    setNoteType(note.noteType);
    setContent(note.content ?? "");
    setChecklistItems(note.checklistItems ?? []);
    setNewItemText("");
    setCategory(note.category);
    setColor(note.color);
    setIsPinned(note.isPinned);
    setShowOnDashboard(note.showOnDashboard);
    setModalOpen(true);
  }

  function addDraftChecklistItem() {
    const clean = newItemText.trim();
    if (!clean) return;
    setChecklistItems((prev) => [
      ...prev,
      {
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random()}`,
        text: clean,
        checked: false,
      },
    ]);
    setNewItemText("");
  }

  function removeDraftChecklistItem(id: string) {
    setChecklistItems((prev) => prev.filter((i) => i.id !== id));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    // If user typed a checklist item without clicking +, include it automatically
    let finalItems = checklistItems;
    if (noteType === "checklist" && newItemText.trim()) {
      finalItems = [
        ...checklistItems,
        {
          id:
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random()}`,
          text: newItemText.trim(),
          checked: false,
        },
      ];
    }

    setSaving(true);
    try {
      const payload = {
        householdId,
        title,
        noteType,
        content: noteType === "note" ? content : null,
        checklistItems: noteType === "checklist" ? finalItems : [],
        category,
        color,
        isPinned,
        showOnDashboard,
      };
      if (editingNote) {
        await updatePinboardNoteAction({ ...payload, noteId: editingNote.id });
        toast.success("Note updated");
      } else {
        await createPinboardNoteAction(payload);
        toast.success("Added to pinboard");
      }
      setModalOpen(false);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save note.");
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePin(note: PinboardNoteRecord) {
    try {
      await togglePinboardPinAction({
        householdId,
        noteId: note.id,
        isPinned: !note.isPinned,
      });
      toast.success(note.isPinned ? "Unpinned" : "Pinned to top");
      router.refresh();
    } catch {
      toast.error("Could not update pin.");
    }
  }

  async function handleToggleDashboard(note: PinboardNoteRecord) {
    try {
      await togglePinboardDashboardAction({
        householdId,
        noteId: note.id,
        showOnDashboard: !note.showOnDashboard,
      });
      toast.success(
        note.showOnDashboard
          ? "Removed from Today dashboard"
          : "Shown on Today dashboard"
      );
      router.refresh();
    } catch {
      toast.error("Could not update dashboard notice.");
    }
  }

  async function handleToggleItem(note: PinboardNoteRecord, itemId: string) {
    try {
      await toggleChecklistItemAction({
        householdId,
        noteId: note.id,
        itemId,
      });
      router.refresh();
    } catch {
      toast.error("Could not update checklist item.");
    }
  }

  async function handleResetChecklist(note: PinboardNoteRecord) {
    try {
      await resetChecklistAction({ householdId, noteId: note.id });
      toast.success(`Reset "${note.title}"`);
      router.refresh();
    } catch {
      toast.error("Could not reset checklist.");
    }
  }

  function handleCopy(note: PinboardNoteRecord) {
    const formatted = formatNoteForClipboard(note);
    navigator.clipboard.writeText(formatted);
    toast.success("Copied to clipboard!");
  }

  async function handleDelete(note: PinboardNoteRecord) {
    if (!confirm(`Delete "${note.title}"?`)) return;
    try {
      await deletePinboardNoteAction({ householdId, noteId: note.id });
      toast.success("Note deleted");
      router.refresh();
    } catch {
      toast.error("Could not delete note.");
    }
  }

  function renderNoteCard(note: PinboardNoteRecord) {
    const colorClass = COLOR_STYLES[note.color]?.card ?? COLOR_STYLES.default.card;
    const progress =
      note.noteType === "checklist"
        ? getChecklistProgress(note.checklistItems)
        : null;

    return (
      <article
        key={note.id}
        className={cn(
          "mb-4 break-inside-avoid rounded-xl border p-4 shadow-xs transition-shadow hover:shadow-sm",
          colorClass
        )}
      >
        {/* Top row */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-1">
            <h3 className="font-semibold leading-snug break-words">
              {note.title}
            </h3>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className="capitalize text-[11px]">
                {note.category}
              </Badge>
              {note.showOnDashboard && (
                <Badge variant="warning" className="gap-1 text-[11px]">
                  <SunMedium className="h-3 w-3" />
                  Today
                </Badge>
              )}
              {progress && progress.total > 0 && (
                <Badge variant="secondary" className="text-[11px]">
                  {progress.completed}/{progress.total}
                </Badge>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleTogglePin(note)}
            className={cn(
              "rounded-md p-1.5 transition-colors cursor-pointer",
              note.isPinned
                ? "text-primary hover:bg-black/5 dark:hover:bg-white/10"
                : "text-muted-foreground hover:bg-black/5 hover:text-foreground dark:hover:bg-white/10"
            )}
            title={note.isPinned ? "Unpin" : "Pin to top"}
            aria-label={note.isPinned ? "Unpin note" : "Pin note"}
          >
            <Pin
              className={cn("h-4 w-4", note.isPinned && "fill-current")}
            />
          </button>
        </div>

        {/* Body */}
        <div className="mt-3">
          {note.noteType === "note" ? (
            note.content ? (
              <p className="whitespace-pre-wrap break-words text-sm text-foreground/90">
                {note.content}
              </p>
            ) : (
              <p className="text-xs italic text-muted-foreground">Empty note</p>
            )
          ) : (
            <div className="space-y-2">
              {note.checklistItems.length === 0 ? (
                <p className="text-xs italic text-muted-foreground">
                  No checklist items yet.
                </p>
              ) : (
                <ul className="space-y-1.5">
                  {note.checklistItems.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleToggleItem(note, item.id)}
                        className="flex w-full items-start gap-2 text-left text-sm cursor-pointer hover:opacity-80"
                      >
                        {item.checked ? (
                          <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                        ) : (
                          <Square className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <span
                          className={cn(
                            "break-words",
                            item.checked && "line-through text-muted-foreground"
                          )}
                        >
                          {item.text}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {progress && progress.completed > 0 && (
                <button
                  type="button"
                  onClick={() => handleResetChecklist(note)}
                  className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-muted-foreground hover:text-primary cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  Uncheck all
                </button>
              )}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-2.5">
          <span className="truncate text-[11px] text-muted-foreground">
            {note.updatedByName ? `Updated by ${note.updatedByName}` : ""}
          </span>
          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => handleCopy(note)}
              title="Copy to clipboard"
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "h-7 w-7",
                note.showOnDashboard && "text-primary"
              )}
              onClick={() => handleToggleDashboard(note)}
              title={
                note.showOnDashboard
                  ? "Hide from Today dashboard"
                  : "Show on Today dashboard"
              }
            >
              <SunMedium className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => openEdit(note)}
              title="Edit"
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={() => handleDelete(note)}
              title="Delete"
            >
              <Trash2 className="h-3.5 w-3.5 text-destructive" />
            </Button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {householdName}
          </p>
          <h1 className="text-2xl font-bold tracking-tight">Pinboard</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => openCreate("checklist")}>
            <ListChecks className="h-4 w-4" />
            New Checklist
          </Button>
          <Button onClick={() => openCreate("note")}>
            <Plus className="h-4 w-4" />
            New Note
          </Button>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search notes & checklists..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setCategoryFilter(cat.value)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer",
                categoryFilter === cat.value
                  ? "bg-primary text-primary-foreground"
                  : "bg-secondary text-secondary-foreground hover:opacity-80"
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Masonry Board */}
      {filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <StickyNote className="mx-auto mb-3 h-9 w-9 text-muted-foreground/60" />
            <p className="font-medium">
              {notes.length === 0
                ? "Your household pinboard is empty"
                : "No matching notes found"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {notes.length === 0
                ? "Pin Wi-Fi passwords, pet care info, emergency contacts, or reusable packing checklists."
                : "Try adjusting your search or category filter."}
            </p>
            {notes.length === 0 && (
              <div className="mt-4 flex justify-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => openCreate("checklist")}
                >
                  New Checklist
                </Button>
                <Button onClick={() => openCreate("note")}>New Note</Button>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {pinnedNotes.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Pinned
              </p>
              <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
                {pinnedNotes.map(renderNoteCard)}
              </div>
            </div>
          )}

          {otherNotes.length > 0 && (
            <div className="space-y-2.5">
              {pinnedNotes.length > 0 && (
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Notes
                </p>
              )}
              <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">
                {otherNotes.map(renderNoteCard)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingNote ? "Edit Pinboard Card" : "New Pinboard Card"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setNoteType("note")}
              className={cn(
                "flex-1 rounded-md border py-1.5 text-xs font-medium transition-colors cursor-pointer",
                noteType === "note"
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border text-muted-foreground"
              )}
            >
              Text Note
            </button>
            <button
              type="button"
              onClick={() => setNoteType("checklist")}
              className={cn(
                "flex-1 rounded-md border py-1.5 text-xs font-medium transition-colors cursor-pointer",
                noteType === "checklist"
                  ? "border-primary bg-accent text-accent-foreground"
                  : "border-border text-muted-foreground"
              )}
            >
              Checklist
            </button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pb-title">Title</Label>
            <Input
              id="pb-title"
              required
              placeholder={
                noteType === "checklist"
                  ? "e.g., Vacation Lock-Up Checklist"
                  : "e.g., Guest Wi-Fi, Emergency Contacts"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          {noteType === "note" ? (
            <div className="space-y-1.5">
              <Label htmlFor="pb-content">Content</Label>
              <Textarea
                id="pb-content"
                rows={5}
                placeholder="Write details here..."
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
            </div>
          ) : (
            <div className="space-y-2">
              <Label>Checklist Items</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="Add an item and press Enter..."
                  value={newItemText}
                  onChange={(e) => setNewItemText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addDraftChecklistItem();
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={addDraftChecklistItem}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {checklistItems.length > 0 && (
                <ul className="max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-border p-2.5">
                  {checklistItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="truncate">{item.text}</span>
                      <button
                        type="button"
                        onClick={() => removeDraftChecklistItem(item.id)}
                        className="text-muted-foreground hover:text-destructive cursor-pointer"
                        aria-label="Remove item"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="pb-cat">Category</Label>
              <Select
                id="pb-cat"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as PinboardCategory)
                }
              >
                <option value="general">General</option>
                <option value="house">House</option>
                <option value="emergency">Emergency</option>
                <option value="pets">Pets</option>
                <option value="travel">Travel</option>
                <option value="school">School</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Color Accent</Label>
              <div className="flex items-center gap-2 pt-1">
                {(Object.keys(COLOR_STYLES) as PinboardColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    title={COLOR_STYLES[c].label}
                    aria-label={COLOR_STYLES[c].label}
                    className={cn(
                      "h-6 w-6 rounded-full border-2 transition-transform cursor-pointer",
                      COLOR_STYLES[c].swatch,
                      color === c && "scale-110 ring-2 ring-primary ring-offset-2"
                    )}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              Pin to top
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={showOnDashboard}
                onChange={(e) => setShowOnDashboard(e.target.checked)}
                className="h-4 w-4 rounded border-input accent-primary"
              />
              Show on Today dashboard
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingNote ? "Save Changes" : "Create"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
