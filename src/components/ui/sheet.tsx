"use client";

import {
  useEffect,
  useId,
  useRef,
  type PointerEvent,
  type ReactNode,
} from "react";
import { X } from "./icons";

const DISMISS_DISTANCE = 110;

/** Modal sheet on the native dialog element: focus trap, Escape, and top layer for free. */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const dragStart = useRef<number | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.style.removeProperty("--drag");
      dialog.style.removeProperty("--drag-progress");
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if (window.matchMedia("(min-width: 640px)").matches) return;
    if ((e.target as HTMLElement).closest("button")) return;
    dragStart.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
    ref.current?.setAttribute("data-dragging", "true");
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (dragStart.current === null) return;
    const distance = Math.max(0, e.clientY - dragStart.current);
    const progress = Math.min(1, distance / (DISMISS_DISTANCE * 2.4));
    ref.current?.style.setProperty("--drag", `${distance}px`);
    ref.current?.style.setProperty("--drag-progress", String(progress));
  }

  function handlePointerEnd(e: PointerEvent<HTMLDivElement>) {
    if (dragStart.current === null) return;
    const distance = e.clientY - dragStart.current;
    dragStart.current = null;
    ref.current?.removeAttribute("data-dragging");
    if (e.type === "pointerup" && distance > DISMISS_DISTANCE) {
      onClose();
    } else {
      ref.current?.style.setProperty("--drag", "0px");
      ref.current?.style.setProperty("--drag-progress", "0");
    }
  }

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="shrink-0 touch-none select-none px-5 pb-3 pt-2.5 sm:touch-auto sm:pt-5"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-fill sm:hidden"
        />
        <div className="flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-title font-bold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-1 flex size-9 items-center justify-center rounded-full bg-fill text-secondary transition duration-150 ease-ios hover:text-label active:scale-90"
          >
            <X weight="bold" className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      {children}
    </dialog>
  );
}
