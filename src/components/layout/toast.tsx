"use client";

import { useEffect, useRef, useState } from "react";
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
  const undoneIdRef = useRef<number | null>(null);

  if (notice !== prevNotice) {
    setPrevNotice(notice);
    if (notice?.id !== prevNotice?.id) {
      setHeld(false);
    }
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
      setHeld(false);
    }, EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [exiting]);

  async function handleUndo() {
    const active = notice ?? displayed;
    if (!active || undoneIdRef.current === active.id) return;
    undoneIdRef.current = active.id;
    const undo = active.undo;
    dismissNotice();
    setHeld(false);
    try {
      await undo?.();
    } catch (err) {
      notifyError(messageOf(err, "Could not undo"));
    }
  }

  const isError = displayed?.tone === "error";

  return (
    <div
      style={{ viewTransitionName: "app-toast" }}
      className="pointer-events-none fixed inset-x-4 bottom-[calc(var(--tabbar-height)+0.75rem)] z-40 flex justify-center md:bottom-8 md:left-60"
    >
      <div
        role={isError ? "alert" : "status"}
        aria-live={isError ? "assertive" : "polite"}
        aria-atomic="true"
        className="flex max-w-full justify-center"
      >
        {displayed ? (
          <div
            key={displayed.id}
            onPointerEnter={(e) => {
              if (e.pointerType === "mouse") setHeld(true);
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") setHeld(false);
            }}
            onFocus={() => setHeld(true)}
            onBlur={() => setHeld(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.stopPropagation();
                dismissNotice();
              }
            }}
            className={cn(
              "flex min-h-13 max-w-full items-center gap-2.5 rounded-full bg-label pl-4 pr-2 text-inverse shadow-[0_8px_28px_-6px_rgba(0,0,0,0.18)]",
              exiting
                ? "pointer-events-none animate-toast-out"
                : "pointer-events-auto animate-toast"
            )}
          >
            {isError ? (
              <WarningCircle
                weight="fill"
                className="size-5 shrink-0 text-red-300 dark:text-red-700"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle
                weight="fill"
                className="size-5 shrink-0 text-emerald-300 dark:text-emerald-700"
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
                className="relative h-9 shrink-0 rounded-full bg-inverse/15 px-4 text-sub font-semibold transition duration-150 ease-ios after:absolute after:-inset-y-1 after:-inset-x-1 hover:bg-inverse/25 active:scale-[var(--motion-scale-press)]"
              >
                Undo
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
