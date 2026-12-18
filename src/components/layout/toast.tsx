"use client";

import { useEffect, useState } from "react";
import { messageOf } from "@/lib/api-client";
import { useDay } from "@/components/day/day-provider";
import { CheckCircle, WarningCircle } from "@/components/ui/icons";

const VISIBLE_MS = 5000;

export function Toast() {
  const { notice, dismissNotice, notifyError } = useDay();
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (!notice || held) return;
    const timer = setTimeout(dismissNotice, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [notice, held, dismissNotice]);

  async function handleUndo() {
    const undo = notice?.undo;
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
      className="pointer-events-none fixed inset-x-4 bottom-[calc(max(1rem,env(safe-area-inset-bottom))+4.75rem)] z-40 flex justify-center md:bottom-8 md:left-[14.5rem]"
    >
      {notice ? (
        <div
          key={notice.id}
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          className="pointer-events-auto flex min-h-13 max-w-full animate-toast items-center gap-2.5 rounded-full bg-label pl-4 pr-2 text-inverse shadow-[0_12px_32px_-8px_rgba(0,0,0,0.35)]"
        >
          {notice.tone === "error" ? (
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
            {notice.text}
          </span>
          {notice.undo ? (
            <button
              type="button"
              onClick={handleUndo}
              className="h-9 shrink-0 rounded-full bg-inverse/15 px-4 text-sub font-semibold"
            >
              Undo
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
