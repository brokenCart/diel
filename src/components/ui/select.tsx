"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { ValueRow } from "./form";
import { Check } from "./icons";

const OPTION_PX = 44;
const MARGIN_PX = 8;

/** Form row that opens a menu of a few options. Use a search sheet for long lists. */
export function SelectRow<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", at: 0 });
  const selectedIndex = options.findIndex((option) => option.value === value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (!open) return;
    // The menu does not follow its row, so it closes when the row moves.
    const close = (e: Event) => {
      if (e.target instanceof Node && menuRef.current?.contains(e.target)) return;
      menuRef.current?.hidePopover();
    };
    window.addEventListener("scroll", close, { capture: true, passive: true });
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, { capture: true });
      window.removeEventListener("resize", close);
    };
  }, [open]);

  function place() {
    const menu = menuRef.current;
    const row = triggerRef.current?.getBoundingClientRect();
    if (!menu || !row) return;
    const { clientWidth, clientHeight } = document.documentElement;
    const height = options.length * OPTION_PX + 12;
    const above = row.bottom + height + MARGIN_PX > clientHeight && row.top > height;
    menu.style.right = `${Math.max(MARGIN_PX, clientWidth - row.right + MARGIN_PX)}px`;
    menu.style.top = above ? "auto" : `${row.bottom - 4}px`;
    menu.style.bottom = above ? `${clientHeight - row.top - 4}px` : "auto";
    menu.style.transformOrigin = above ? "bottom right" : "top right";
  }

  function pick(index: number) {
    menuRef.current?.hidePopover();
    const next = options[index];
    if (next && next.value !== value) onChange(next.value);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const last = options.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(last, active + 1),
      ArrowUp: Math.max(0, active - 1),
      Home: 0,
      End: last,
    };
    if (e.key in moves) {
      e.preventDefault();
      setActive(moves[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      pick(active);
    } else if (e.key === "Tab") {
      menuRef.current?.hidePopover();
    } else if (e.key.length === 1) {
      const now = e.timeStamp;
      const text =
        (now - typed.current.at < 700 ? typed.current.text : "") + e.key.toLowerCase();
      typed.current = { text, at: now };
      const match = options.findIndex((option) =>
        option.label.toLowerCase().startsWith(text)
      );
      if (match >= 0) setActive(match);
    }
  }

  return (
    <>
      <ValueRow
        ref={triggerRef}
        label={label}
        value={options[selectedIndex]?.label ?? String(value)}
        popoverTarget={`${id}-menu`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          menuRef.current?.showPopover();
        }}
      />
      <div
        ref={(node) => {
          menuRef.current = node;
          // Moves focus as the menu opens, so the next key press is not lost.
          node?.setAttribute("autofocus", "");
        }}
        id={`${id}-menu`}
        popover="auto"
        role="listbox"
        tabIndex={-1}
        aria-label={label}
        aria-activedescendant={`${id}-${active}`}
        onKeyDown={handleKeyDown}
        onBeforeToggle={(e) => {
          if (e.newState !== "open") return;
          setActive(Math.max(0, selectedIndex));
          place();
        }}
        onToggle={(e) => setOpen(e.newState === "open")}
        className="menu"
      >
        {options.map((option, index) => (
          <div
            key={option.value}
            id={`${id}-${index}`}
            role="option"
            aria-selected={index === selectedIndex}
            onClick={() => pick(index)}
            onPointerMove={() => setActive(index)}
            className={cn(
              "flex h-11 cursor-pointer items-center gap-6 rounded-xl px-3 text-headline transition-colors duration-150 active:bg-fill",
              index === active ? "bg-fill" : "",
              index === selectedIndex ? "font-semibold" : ""
            )}
          >
            <span className="flex-1 whitespace-nowrap">{option.label}</span>
            <Check
              weight="bold"
              aria-hidden="true"
              className={cn(
                "size-4 shrink-0 transition-opacity duration-150",
                index === selectedIndex ? "opacity-100" : "opacity-0"
              )}
            />
          </div>
        ))}
      </div>
    </>
  );
}
