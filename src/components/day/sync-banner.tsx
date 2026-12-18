"use client";

import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { ArrowsClockwise, CloudSlash } from "@/components/ui/icons";
import { Collapsible } from "@/components/ui/motion";
import { useDay } from "./day-provider";

function entryCount(count: number): string {
  return `${count} ${count === 1 ? "entry" : "entries"}`;
}

/** Says when entries are only on this device. Hidden while sync works. */
export function SyncBanner() {
  const { sync } = useDay();
  const { enabled, status, pending } = sync;

  const problem = !enabled || status === "syncing" ? null : status;
  const text =
    problem === "offline"
      ? pending > 0
        ? `Offline. ${entryCount(pending)} waiting to sync.`
        : "Offline. New entries sync when you reconnect."
      : problem === "signed-out"
        ? "You are signed out. Sign in to sync."
        : problem === "server" && pending > 0
          ? `Could not sync ${entryCount(pending)}.`
          : null;

  // Retries run in the background, so the banner stays until one succeeds.
  const [shown, setShown] = useState<{ open: boolean; text: string; problem: string }>({
    open: false,
    text: "",
    problem: "",
  });
  if (status !== "syncing") {
    if (text && problem) {
      if (!shown.open || shown.text !== text) setShown({ open: true, text, problem });
    } else if (shown.open) {
      setShown({ ...shown, open: false });
    }
  }

  return (
    <Collapsible open={shown.open}>
      <div
        role="status"
        className="flex min-h-13 items-center gap-3 rounded-2xl bg-surface py-2 pl-4 pr-2.5 text-sub font-medium"
      >
        <CloudSlash
          weight="fill"
          className="size-5 shrink-0 text-secondary"
          aria-hidden="true"
        />
        <span className="min-w-0 flex-1 tabular-nums">{shown.text}</span>
        {shown.problem === "signed-out" ? (
          // A full page load, so the sign-in page comes from the server.
          <a href="/login" className={buttonClasses({ variant: "quiet", className: "h-9" })}>
            Sign in
          </a>
        ) : (
          <Button
            variant="quiet"
            onClick={() => void sync.sync()}
            disabled={status === "syncing"}
            className="h-9"
          >
            <ArrowsClockwise weight="bold" className="size-4" aria-hidden="true" />
            Retry
          </Button>
        )}
      </div>
    </Collapsible>
  );
}
