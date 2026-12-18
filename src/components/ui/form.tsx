"use client";

import type { ComponentProps, KeyboardEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Icon } from "./icons";

/** Inset grouped list, the container for form rows and entries. */
export function Group({
  title,
  headingLevel: Heading = "h3",
  footer,
  children,
  className,
}: {
  title?: string;
  headingLevel?: "h2" | "h3";
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section>
      {title ? (
        <Heading className="mb-2 px-1 text-headline font-semibold">{title}</Heading>
      ) : null}
      <div
        className={cn(
          "divide-y divide-separator overflow-hidden rounded-2xl bg-group",
          className
        )}
      >
        {children}
      </div>
      {footer ? (
        <p className="mt-2 px-4 text-foot text-secondary">{footer}</p>
      ) : null}
    </section>
  );
}

/** Label on the left, right-aligned value field with its unit. */
export function FieldRow({
  label,
  unit,
  id,
  className,
  ...props
}: ComponentProps<"input"> & { label: string; unit?: string; id: string }) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-12 cursor-text items-center gap-3 px-4 transition-colors duration-150 focus-within:bg-fill"
    >
      <span className="shrink-0 text-headline">{label}</span>
      <input
        id={id}
        className={cn(
          "h-12 w-full min-w-0 flex-1 bg-transparent text-right text-headline tabular-nums text-label outline-none placeholder:text-secondary",
          className
        )}
        {...props}
      />
      {unit ? <span className="shrink-0 text-sub text-secondary">{unit}</span> : null}
    </label>
  );
}

export function SwitchRow({
  label,
  detail,
  checked,
  onChange,
}: {
  label: string;
  detail?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex min-h-12 items-center gap-3 px-4 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block text-headline">{label}</span>
        {detail ? (
          <span className="block text-foot text-secondary">{detail}</span>
        ) : null}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-8 w-13 shrink-0 rounded-full bg-fill outline-offset-2 transition-colors duration-200 after:absolute after:left-0.5 after:top-0.5 after:size-7 after:rounded-full after:bg-white after:shadow-[0_2px_6px_rgba(0,0,0,0.2)] after:transition-transform after:duration-200 after:ease-ios peer-checked:bg-emerald-500 peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-sky-500"
      />
    </label>
  );
}

const NEXT_KEYS = ["ArrowRight", "ArrowDown"];
const PREV_KEYS = ["ArrowLeft", "ArrowUp"];

/** Radio group with a thumb that slides between equal segments. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  const activeIndex = options.findIndex((option) => option.value === value);

  function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = NEXT_KEYS.includes(e.key) ? 1 : PREV_KEYS.includes(e.key) ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    const next = (index + step + options.length) % options.length;
    onChange(options[next].value);
    e.currentTarget.parentElement
      ?.querySelectorAll<HTMLButtonElement>('[role="radio"]')
      [next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="relative grid auto-cols-fr grid-flow-col rounded-full bg-fill p-1"
    >
      {activeIndex >= 0 ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-1 left-1 rounded-full bg-thumb shadow-[0_2px_8px_rgba(0,0,0,0.12)] transition-transform duration-300 ease-ios"
          style={{
            width: `calc((100% - 0.5rem) / ${options.length})`,
            transform: `translateX(${activeIndex * 100}%)`,
          }}
        />
      ) : null}
      {options.map((option, index) => {
        const active = index === activeIndex;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active || (activeIndex === -1 && index === 0) ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              "relative h-9 truncate rounded-full px-1 text-sub transition-colors duration-150",
              active ? "font-semibold text-label" : "font-medium text-secondary hover:text-label"
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Large centered number, the main value of a log sheet. */
export function HeroNumberInput({
  id,
  label,
  unit,
  value,
  onChange,
  step = "any",
  placeholder,
  className,
}: {
  id: string;
  label: string;
  unit: string;
  placeholder?: string;
  value: string;
  onChange: (next: string) => void;
  step?: string;
  className?: string;
}) {
  return (
    <label
      htmlFor={id}
      className="flex cursor-text items-baseline justify-center gap-1.5"
    >
      <span className="sr-only">{label}</span>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        step={step}
        required
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ width: `${Math.max(1, value.length) * 0.66 + 0.1}em` }}
        className={cn(
          "max-w-[60vw] bg-transparent text-center text-hero font-bold tabular-nums outline-none placeholder:opacity-40",
          className
        )}
      />
      <span className="text-title font-semibold text-secondary">{unit}</span>
    </label>
  );
}

/** Pill that toggles or picks one option. */
export function Chip({
  selected,
  icon: Glyph,
  children,
  className,
  ...props
}: ComponentProps<"button"> & { selected: boolean; icon?: Icon }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sub transition duration-150 ease-ios hover:opacity-90 active:scale-[var(--motion-scale-press)]",
        selected
          ? "bg-label font-semibold text-inverse"
          : "bg-group font-medium text-label",
        className
      )}
      {...props}
    >
      {Glyph ? <Glyph weight="fill" className="size-4" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
