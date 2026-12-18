"use client";

import { useEffect, useState } from "react";
import { messageOf } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { useDay } from "@/components/day/day-provider";
import { CheckCircle, WarningCircle } from "@/components/ui/icons";

const VISIBLE_MS = 5000;
const EXIT_MS = 190;

export function Toast() {
  const { notice, dismissNotice, notifyError } = useDay();
  const [held, setHeld] = useState(false);
  const [prevNotice, setPrevNotice] = useState(notice);
  const [displayed, setDisplayed] = useState(notice);
  const [exiting, setExiting] = useState(false);

  if (notice !== prevNotice) {
    setPrevNotice(notice);
    if (notice) {
      setDisplayed(notice);
      setExiting(false);
    } else if (displayed) {
      setExiting(true);
    }
  }

  useEffect(() => {
    if (!notice || held) return;
    const timer = setTimeout(dismissNotice, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [notice, held, dismissNotice]);

  useEffect(() => {
    if (!exiting) return;
    const timer = window.setTimeout(() => {
      setDisplayed(null);
      setExiting(false);
    }, EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [exiting]);

  async function handleUndo() {
    const undo = notice?.undo ?? displayed?.undo;
    dismissNotice();
    setHeld(false);
    try {
      await undo?.();
    } catch (err) {
      notifyError(messageOf(err, "Could not undo"));
    }
  }

  return (
    <div
      role="status"
      style={{ viewTransitionName: "app-toast" }}
      className="pointer-events-none fixed inset-x-4 bottom-[calc(max(1rem,env(safe-area-inset-bottom))+4.75rem)] z-40 flex justify-center md:bottom-8 md:left-[14.5rem]"
    >
      {displayed ? (
        <div
          key={displayed.id}
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          className={cn(
            "flex min-h-13 max-w-full items-center gap-2.5 rounded-full bg-label pl-4 pr-2 text-inverse shadow-[0_12px_32px_-8px_rgba(0,0,0,0.35)]",
            exiting
              ? "pointer-events-none animate-toast-out"
              : "pointer-events-auto animate-toast"
          )}
        >
          {displayed.tone === "error" ? (
            <WarningCircle
              weight="fill"
              className="size-5 shrink-0 text-red-400 dark:text-red-600"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle
              weight="fill"
              className="size-5 shrink-0 text-emerald-400 dark:text-emerald-600"
              aria-hidden="true"
            />
          )}
          <span className="line-clamp-2 min-w-0 py-1.5 pr-2 text-sub font-semibold">
            {displayed.text}
          </span>
          {displayed.undo ? (
            <button
              type="button"
              disabled={exiting}
              onClick={handleUndo}
              className="h-9 shrink-0 rounded-full bg-inverse/15 px-4 text-sub font-semibold transition duration-150 ease-ios hover:bg-inverse/25 active:scale-95"
            >
              Undo
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
