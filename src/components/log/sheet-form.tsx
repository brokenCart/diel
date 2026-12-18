"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { messageOf } from "@/lib/api-client";
import { ErrorNote } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** Scrolling sheet body with the submit button pinned under it. */
export function SheetForm({
  submitLabel,
  onSubmit,
  topSlot,
  hideSubmit = false,
  children,
}: {
  submitLabel: string;
  /** Rejects with a message to show in the sheet. */
  onSubmit: () => Promise<void>;
  topSlot?: ReactNode;
  hideSubmit?: boolean;
  children: ReactNode;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting || hideSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit();
    } catch (err) {
      setError(messageOf(err, "Could not save entry"));
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      {topSlot ? <div className="shrink-0 px-5 pb-3 pt-1">{topSlot}</div> : null}
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pb-4 pt-1">
        {children}
      </div>
      {hideSubmit ? null : (
        <div className="shrink-0 space-y-3 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
          {error ? <ErrorNote>{error}</ErrorNote> : null}
          <Button type="submit" size="lg" disabled={submitting} className="w-full">
            {submitting ? "Saving" : submitLabel}
          </Button>
        </div>
      )}
    </form>
  );
}

/** Horizontal row of chips that scrolls past the sheet's padding. */
export function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 py-1"
    >
      {children}
    </div>
  );
}
