"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { messageOf } from "@/lib/api-client";
import { reportInvalid } from "@/lib/form-validation";
import { ErrorNote } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Collapsible } from "@/components/ui/motion";

/** Scrolling sheet body with the submit button pinned under it. */
export function SheetForm({
  submitLabel,
  onSubmit,
  topSlot,
  hideSubmit = false,
  children,
}: {
  submitLabel: string;
  /** Rejects with a message to show in the sheet. Resolves to "stay" when the sheet stays open. */
  onSubmit: () => Promise<void | "stay">;
  topSlot?: ReactNode;
  hideSubmit?: boolean;
  children: ReactNode;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  if (error && error !== lastError) setLastError(error);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting || hideSubmit) return;
    const invalid = reportInvalid(e.currentTarget);
    if (invalid) {
      setError(invalid);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      if ((await onSubmit()) === "stay") setSubmitting(false);
    } catch (err) {
      setError(messageOf(err, "Could not save entry"));
      setSubmitting(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      {topSlot ? <div className="shrink-0 px-5 pb-3 pt-1">{topSlot}</div> : null}
      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-5 pb-4 pt-1">
        {children}
      </div>
      {hideSubmit ? null : (
        <div className="shrink-0 space-y-3 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
          <Collapsible open={Boolean(error)}>
            {lastError ? <ErrorNote>{lastError}</ErrorNote> : null}
          </Collapsible>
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
