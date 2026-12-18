"use client";

import { useState, type ReactNode } from "react";
import { messageOf } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CaretRight, IconTile, Minus, Plus } from "@/components/ui/icons";
import { useDay } from "./day-provider";
import type { Entry } from "./entries";

export function EntryRow({
  entry,
  editing,
  onDelete,
  onEdit,
  deleting,
  fresh = false,
  detail,
}: {
  entry: Entry;
  editing: boolean;
  onDelete: () => void;
  onEdit?: () => void;
  deleting: boolean;
  fresh?: boolean;
  detail?: ReactNode;
}) {
  const headerContent = (
    <>
      <div className="min-w-0 flex-1 text-left">
        <div className="truncate text-headline font-semibold">{entry.title}</div>
        <div className="text-foot tabular-nums text-secondary">
          {entry.subtitle}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <div className="text-headline font-semibold tabular-nums">
          {entry.value}
          {entry.unit ? (
            <span className="text-foot font-medium text-secondary">
              {" "}
              {entry.unit}
            </span>
          ) : null}
        </div>
        {onEdit && !editing ? (
          <CaretRight
            weight="bold"
            aria-hidden="true"
            className="size-3.5 text-secondary transition-transform duration-200 ease-ios group-hover:translate-x-0.5"
          />
        ) : null}
      </div>
    </>
  );

  return (
    <li
      className={cn(
        "flex pl-4 transition duration-200 ease-ios [&:last-child>div:last-child]:border-0",
        fresh ? "animate-row-in" : "",
        deleting ? "scale-[0.99] opacity-40" : ""
      )}
    >
      <div
        aria-hidden={!editing || undefined}
        inert={!editing ? true : undefined}
        className={cn(
          "mt-5 shrink-0 transition-[width,margin,opacity,scale] duration-[var(--duration-state)] ease-ios",
          editing
            ? "mr-3 w-6 scale-100 opacity-100"
            : "pointer-events-none mr-0 w-0 scale-50 opacity-0"
        )}
      >
        <button
          type="button"
          onClick={onDelete}
          disabled={deleting}
          aria-label={`Delete ${entry.title}, ${entry.value}`}
          className="relative flex size-6 items-center justify-center rounded-full bg-red-500 text-white transition-transform duration-150 ease-ios active:scale-90 after:absolute after:-inset-2.5"
        >
          <Minus weight="bold" className="size-3.5" aria-hidden="true" />
        </button>
      </div>
      <IconTile domain={entry.domain} icon={entry.icon} className="my-3 mr-3" />
      <div className="min-w-0 flex-1 border-b border-separator py-3 pr-4">
        {onEdit ? (
          <button
            type="button"
            onClick={onEdit}
            disabled={editing || deleting}
            aria-label={`Edit ${entry.title}, ${entry.value}${entry.unit ? ` ${entry.unit}` : ""}`}
            className="group -mx-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl px-2 py-0.5 transition-colors duration-150 hover:bg-fill/50 active:bg-fill disabled:hover:bg-transparent"
          >
            {headerContent}
          </button>
        ) : (
          <div className="flex items-center gap-3">{headerContent}</div>
        )}
        {detail}
      </div>
    </li>
  );
}

export function EntryList({
  title,
  summary,
  entries,
  emptyText,
  addLabel,
  onAdd,
  onEdit,
  renderDetail,
}: {
  title: string;
  /** Total shown beside the title. */
  summary?: string;
  entries: Entry[];
  emptyText: string;
  addLabel: string;
  onAdd: () => void;
  onEdit?: (entry: Entry) => void;
  renderDetail?: (entry: Entry) => ReactNode;
}) {
  const { dateStr, deleteLog, notifyError } = useDay();
  const [editing, setEditing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const isEditing = editing && entries.length > 0;

  const entryKeys = entries.map((entry) => `${entry.domain}-${entry.id}`);
  const entrySig = `${dateStr}:${entryKeys.join(",")}`;
  const [tracker, setTracker] = useState<{
    dateStr: string;
    seen: string[];
    fresh: string[];
  }>(() => ({
    dateStr,
    seen: entryKeys,
    fresh: [],
  }));

  const prevSig = `${tracker.dateStr}:${tracker.seen.join(",")}`;
  if (entrySig !== prevSig) {
    if (dateStr !== tracker.dateStr) {
      setTracker({ dateStr, seen: entryKeys, fresh: [] });
    } else {
      const seenSet = new Set(tracker.seen);
      setTracker({
        dateStr,
        seen: entryKeys,
        fresh: entryKeys.filter((key) => !seenSet.has(key)),
      });
    }
  }
  const freshSet = new Set(tracker.fresh);

  async function handleDelete(entry: Entry) {
    setDeletingId(entry.id);
    try {
      await deleteLog(entry.domain, entry.id);
    } catch (err) {
      notifyError(messageOf(err, "Could not delete entry"));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between px-1">
        <h2 className="text-title font-bold">
          {title}
          {summary ? (
            <span className="pl-2 text-sub font-medium tabular-nums text-secondary">
              {summary}
            </span>
          ) : null}
        </h2>
        {entries.length > 0 ? (
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="-mr-2 rounded-full px-3 py-1.5 text-sub font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-95"
          >
            {isEditing ? "Done" : "Edit"}
          </button>
        ) : null}
      </div>
      <div className="overflow-hidden rounded-card bg-surface">
        {entries.length === 0 ? (
          <div className="flex animate-view-in items-center justify-between gap-4 p-4 pl-5">
            <p className="text-sub text-secondary">{emptyText}</p>
            <Button variant="quiet" onClick={onAdd}>
              <Plus weight="bold" className="size-4" aria-hidden="true" />
              {addLabel}
            </Button>
          </div>
        ) : (
          <ul>
            {entries.map((entry) => {
              const key = `${entry.domain}-${entry.id}`;
              return (
                <EntryRow
                  key={key}
                  entry={entry}
                  editing={isEditing}
                  deleting={deletingId === entry.id}
                  fresh={freshSet.has(key)}
                  onDelete={() => handleDelete(entry)}
                  onEdit={onEdit ? () => onEdit(entry) : undefined}
                  detail={renderDetail?.(entry)}
                />
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

