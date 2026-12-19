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
  const dragRef = useRef<{ pointerId: number; startY: number } | null>(null);
  const openRef = useRef(open);
  const backdropDownRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    openRef.current = open;
    const dialog = ref.current;
    if (!dialog) return;
    dragRef.current = null;
    dialog.removeAttribute("data-dragging");
    if (open && !dialog.open) {
      dialog.style.removeProperty("--drag");
      dialog.style.removeProperty("--drag-progress");
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    function clearDrag() {
      if (dragRef.current === null) return;
      dragRef.current = null;
      const dialog = ref.current;
      if (!dialog) return;
      dialog.removeAttribute("data-dragging");
      dialog.style.setProperty("--drag", "0px");
      dialog.style.setProperty("--drag-progress", "0");
    }
    window.addEventListener("blur", clearDrag);
    return () => window.removeEventListener("blur", clearDrag);
  }, []);

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || dragRef.current !== null) return;
    if (window.matchMedia("(min-width: 640px)").matches) return;
    if ((e.target as HTMLElement).closest("button")) return;
    dragRef.current = { pointerId: e.pointerId, startY: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Capture may be refused on synthetic or cancelled pointers.
    }
    ref.current?.setAttribute("data-dragging", "true");
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    const distance = Math.max(0, e.clientY - drag.startY);
    const progress = Math.min(1, distance / (DISMISS_DISTANCE * 2.4));
    ref.current?.style.setProperty("--drag", `${distance}px`);
    ref.current?.style.setProperty("--drag-progress", String(progress));
  }

  function handlePointerEnd(e: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    const distance = e.clientY - drag.startY;
    dragRef.current = null;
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
      onClose={() => {
        if (openRef.current) onClose();
      }}
      onPointerDown={(e) => {
        backdropDownRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        const wasBackdrop = backdropDownRef.current;
        backdropDownRef.current = false;
        if (!wasBackdrop || e.target !== e.currentTarget) return;
        // A top-layer select popover dismisses first before closing the sheet.
        if (e.currentTarget.querySelector(":popover-open")) return;
        onClose();
      }}
    >
      <div
        className="shrink-0 touch-none select-none px-5 pb-3 pt-2.5 sm:touch-auto sm:pt-5"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        onLostPointerCapture={handlePointerEnd}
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
            className="relative -mr-1 flex size-9 items-center justify-center rounded-full bg-fill text-secondary transition duration-150 ease-ios after:absolute after:-inset-1.5 hover:text-label active:scale-[var(--motion-scale-press)]"
          >
            <X weight="bold" className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      {children}
    </dialog>
  );
}
