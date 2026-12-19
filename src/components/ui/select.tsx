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

  function scrollActiveIntoView(index: number) {
    menuRef.current
      ?.querySelector<HTMLElement>(`#${CSS.escape(`${id}-${index}`)}`)
      ?.scrollIntoView({ block: "nearest" });
  }

  function place() {
    const menu = menuRef.current;
    const row = triggerRef.current?.getBoundingClientRect();
    if (!menu || !row) return;
    const { clientWidth, clientHeight } = document.documentElement;
    const desiredHeight = options.length * OPTION_PX + 12;
    const spaceBelow = clientHeight - row.bottom - MARGIN_PX;
    const spaceAbove = row.top - MARGIN_PX;
    const above = spaceBelow < desiredHeight && spaceAbove > spaceBelow;
    const available = above ? spaceAbove : spaceBelow;
    const maxHeight = Math.max(120, Math.min(desiredHeight, available));
    menu.style.maxHeight = `${maxHeight}px`;
    menu.style.maxWidth = `${Math.max(160, clientWidth - MARGIN_PX * 2)}px`;
    menu.style.right = `${Math.max(MARGIN_PX, clientWidth - row.right + MARGIN_PX)}px`;
    if (above) {
      menu.style.top = "auto";
      menu.style.bottom = `${Math.max(MARGIN_PX, clientHeight - row.top - 4)}px`;
      menu.style.transformOrigin = "bottom right";
    } else {
      menu.style.bottom = "auto";
      menu.style.top = `${Math.max(MARGIN_PX, row.bottom - 4)}px`;
      menu.style.transformOrigin = "top right";
    }
  }

  function pick(index: number) {
    menuRef.current?.hidePopover();
    const next = options[index];
    if (next && next.value !== value) onChange(next.value);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (options.length === 0) {
      if (e.key === "Tab") menuRef.current?.hidePopover();
      return;
    }
    const last = options.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(last, active + 1),
      ArrowUp: Math.max(0, active - 1),
      Home: 0,
      End: last,
    };
    const isTypingSpace = e.key === " " && e.timeStamp - typed.current.at < 700 && typed.current.text.length > 0;
    if (e.key in moves) {
      e.preventDefault();
      const next = moves[e.key];
      setActive(next);
      scrollActiveIntoView(next);
    } else if (e.key === "Enter" || (e.key === " " && !isTypingSpace)) {
      e.preventDefault();
      pick(active);
    } else if (e.key === "Tab") {
      menuRef.current?.hidePopover();
    } else if (e.key.length === 1) {
      e.preventDefault();
      const now = e.timeStamp;
      const fresh = now - typed.current.at >= 700;
      const lower = e.key.toLowerCase();
      // Repeating a single letter cycles forward through matching options.
      if (!fresh && typed.current.text.length === 1 && typed.current.text === lower) {
        typed.current = { text: lower, at: now };
        for (let offset = 1; offset <= options.length; offset++) {
          const candidate = (active + offset) % options.length;
          if (options[candidate].label.toLowerCase().startsWith(lower)) {
            setActive(candidate);
            scrollActiveIntoView(candidate);
            break;
          }
        }
        return;
      }
      const text = (fresh ? "" : typed.current.text) + lower;
      typed.current = { text, at: now };
      const match = options.findIndex((option) =>
        option.label.toLowerCase().startsWith(text)
      );
      if (match >= 0) {
        setActive(match);
        scrollActiveIntoView(match);
      }
    }
  }

  return (
    <>
      <ValueRow
        ref={triggerRef}
        label={label}
        value={options[selectedIndex]?.label ?? String(value)}
        popoverTarget={`${id}-menu`}
        aria-controls={`${id}-menu`}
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
        aria-activedescendant={
          open && options.length > 0 ? `${id}-${active}` : undefined
        }
        onKeyDown={handleKeyDown}
        onBeforeToggle={(e) => {
          typed.current = { text: "", at: 0 };
          if (e.newState !== "open") return;
          const next = Math.max(0, selectedIndex);
          setActive(next);
          place();
          requestAnimationFrame(() => scrollActiveIntoView(next));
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
              index === active ? "bg-fill ring-2 ring-inset ring-water" : "",
              index === selectedIndex ? "font-semibold" : ""
            )}
          >
            <span className="min-w-0 flex-1 truncate">{option.label}</span>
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
