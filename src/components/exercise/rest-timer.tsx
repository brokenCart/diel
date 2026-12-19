"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
  ArrowCounterClockwise,
  Pause,
  Play,
  SpeakerHigh,
  SpeakerSlash,
  Timer,
  X,
} from "@/components/ui/icons";
import { Collapsible } from "@/components/ui/motion";

const PRESETS = [60, 90, 120, 180] as const;

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function unlockAudioContext() {
  const ctx = getAudioContext();
  if (ctx && ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }
}

function playCompletionTone() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    const notes = [660, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.08, now + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.18);
    });
  } catch {
    // Ignore audio errors when autoplay is blocked.
  }
}

function RestTimerInner({
  open,
  initialSeconds,
  onDismiss,
}: {
  open: boolean;
  initialSeconds: number;
  onDismiss: () => void;
}) {
  const safeInitial = Math.max(5, Math.round(initialSeconds || 90));
  const [totalSeconds, setTotalSeconds] = useState(safeInitial);
  const [remainingSeconds, setRemainingSeconds] = useState(safeInitial);
  const [running, setRunning] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const deadlineRef = useRef<number | null>(null);
  const remainingRef = useRef<number>(safeInitial);
  const soundEnabledRef = useRef(soundEnabled);
  const beepedRef = useRef(false);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    if (!open || !running) {
      deadlineRef.current = null;
      return;
    }
    if (deadlineRef.current === null) {
      deadlineRef.current = Date.now() + remainingRef.current * 1000;
    }
    const id = window.setInterval(() => {
      const deadline = deadlineRef.current;
      if (deadline === null) return;
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      remainingRef.current = left;
      setRemainingSeconds(left);
      if (left === 0) {
        deadlineRef.current = null;
        setRunning(false);
        if (!beepedRef.current) {
          beepedRef.current = true;
          if (soundEnabledRef.current) {
            playCompletionTone();
          }
        }
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [open, running]);

  function startFrom(seconds: number, nextTotal = totalSeconds) {
    unlockAudioContext();
    const clamped = Math.max(0, Math.round(seconds));
    beepedRef.current = clamped === 0;
    remainingRef.current = clamped;
    setTotalSeconds(Math.max(5, nextTotal, clamped));
    setRemainingSeconds(clamped);
    if (clamped > 0) {
      deadlineRef.current = Date.now() + clamped * 1000;
      setRunning(true);
    } else {
      deadlineRef.current = null;
      setRunning(false);
    }
  }

  function nudge(delta: number) {
    const clamped = Math.max(0, Math.round(remainingSeconds + delta));
    beepedRef.current = clamped === 0;
    remainingRef.current = clamped;
    setTotalSeconds((prev) => Math.max(5, prev, clamped));
    setRemainingSeconds(clamped);
    if (clamped === 0) {
      deadlineRef.current = null;
      setRunning(false);
    } else if (running) {
      deadlineRef.current = Date.now() + clamped * 1000;
    }
  }

  function togglePause() {
    if (running) {
      const left =
        deadlineRef.current !== null
          ? Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000))
          : remainingSeconds;
      deadlineRef.current = null;
      remainingRef.current = left;
      setRemainingSeconds(left);
      setRunning(false);
    } else {
      unlockAudioContext();
      const startSeconds = remainingSeconds > 0 ? remainingSeconds : totalSeconds;
      beepedRef.current = false;
      remainingRef.current = startSeconds;
      setRemainingSeconds(startSeconds);
      deadlineRef.current = Date.now() + startSeconds * 1000;
      setRunning(true);
    }
  }

  const progress =
    totalSeconds > 0
      ? Math.max(0, Math.min(1, remainingSeconds / totalSeconds))
      : 0;
  const done = remainingSeconds === 0;

  return (
    <section
      aria-label="Rest timer"
      className="space-y-3 rounded-2xl bg-group p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-lg bg-orange-500/15 text-exercise">
            <Timer weight="fill" className="size-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-sub font-semibold leading-tight">Rest timer</p>
            <p role="status" aria-live="polite" className="text-foot text-secondary">
              {done ? "Rest complete" : running ? "Resting" : "Paused"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <p className="pr-1 text-title font-bold tabular-nums text-exercise">
            {formatClock(remainingSeconds)}
          </p>
          <button
            type="button"
            aria-label={soundEnabled ? "Mute timer chime" : "Enable timer chime"}
            aria-pressed={soundEnabled}
            onClick={() => setSoundEnabled((v) => !v)}
            className="flex size-8 items-center justify-center rounded-full bg-fill text-secondary transition duration-150 ease-ios hover:text-label active:scale-[var(--motion-scale-press)]"
          >
            {soundEnabled ? (
              <SpeakerHigh weight="fill" className="size-4" aria-hidden="true" />
            ) : (
              <SpeakerSlash weight="fill" className="size-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            aria-label="Dismiss rest timer"
            onClick={onDismiss}
            className="flex size-8 items-center justify-center rounded-full bg-fill text-secondary transition duration-150 ease-ios hover:text-label active:scale-[var(--motion-scale-press)]"
          >
            <X weight="bold" className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="h-1.5 w-full overflow-hidden rounded-full bg-fill"
      >
        <div
          className={cn(
            "h-full w-full origin-left rounded-full transition-[transform,background-color] duration-200 ease-out",
            done ? "bg-emerald-500" : "bg-orange-500"
          )}
          style={{ transform: `scaleX(${progress})` }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => nudge(-15)}
            className="h-8 rounded-full bg-fill px-2.5 text-foot font-semibold tabular-nums transition duration-150 ease-ios hover:bg-fill/80 active:scale-[var(--motion-scale-press)]"
          >
            -15s
          </button>
          <button
            type="button"
            onClick={() => nudge(15)}
            className="h-8 rounded-full bg-fill px-2.5 text-foot font-semibold tabular-nums transition duration-150 ease-ios hover:bg-fill/80 active:scale-[var(--motion-scale-press)]"
          >
            +15s
          </button>
          <button
            type="button"
            onClick={togglePause}
            aria-label={running ? "Pause timer" : "Resume timer"}
            className="flex h-8 items-center gap-1 rounded-full bg-label px-3 text-foot font-semibold text-inverse transition duration-150 ease-ios hover:opacity-90 active:scale-[var(--motion-scale-press)]"
          >
            {running ? (
              <>
                <Pause weight="fill" className="size-3.5" aria-hidden="true" />
                Pause
              </>
            ) : (
              <>
                <Play weight="fill" className="size-3.5" aria-hidden="true" />
                {done ? "Restart" : "Resume"}
              </>
            )}
          </button>
          <button
            type="button"
            aria-label="Reset timer"
            onClick={() => startFrom(totalSeconds, totalSeconds)}
            className="flex size-8 items-center justify-center rounded-full bg-fill text-secondary transition duration-150 ease-ios hover:text-label active:scale-[var(--motion-scale-press)]"
          >
            <ArrowCounterClockwise
              weight="bold"
              className="size-3.5"
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="flex items-center gap-1">
          {PRESETS.map((secs) => (
            <button
              key={secs}
              type="button"
              onClick={() => startFrom(secs, secs)}
              className={cn(
                "h-8 rounded-full px-2.5 text-foot font-semibold tabular-nums transition duration-150 ease-ios active:scale-[var(--motion-scale-press)]",
                totalSeconds === secs
                  ? "bg-orange-500/15 text-exercise"
                  : "bg-fill text-secondary hover:text-label"
              )}
            >
              {secs >= 120 ? `${secs / 60}m` : `${secs}s`}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function RestTimer({
  open,
  initialSeconds,
  triggerKey,
  onDismiss,
}: {
  open: boolean;
  initialSeconds: number;
  triggerKey: number;
  onDismiss: () => void;
}) {
  return (
    <Collapsible open={open} exitMs={200}>
      {triggerKey > 0 ? (
        <RestTimerInner
          key={triggerKey}
          open={open}
          initialSeconds={initialSeconds}
          onDismiss={onDismiss}
        />
      ) : null}
    </Collapsible>
  );
}
