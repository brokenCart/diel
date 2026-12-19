"use client";

import { useRef, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CaretUpDown, MagnifyingGlass, X, type Icon } from "./icons";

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
      className="flex min-h-12 cursor-text items-center gap-3 px-4 transition-colors duration-150 focus-within:bg-fill focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-water has-aria-invalid:bg-destructive/10"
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

/** Row that shows the current choice and opens a menu or sheet to change it. */
export function ValueRow({
  label,
  value,
  className,
  ...props
}: Omit<ComponentProps<"button">, "value"> & { label: string; value: string }) {
  return (
    <button
      type="button"
      className={cn(
        "group flex min-h-12 w-full items-center gap-4 px-4 text-left text-headline transition-colors duration-150 hover:bg-fill/60 focus-visible:-outline-offset-2 active:bg-fill aria-expanded:bg-fill",
        className
      )}
      {...props}
    >
      <span className="shrink-0">{label}</span>
      <span className="ml-auto min-w-0 truncate text-secondary">{value}</span>
      <CaretUpDown
        weight="bold"
        aria-hidden="true"
        className="-ml-2 size-4 shrink-0 text-secondary transition-colors duration-150 group-hover:text-label"
      />
    </button>
  );
}

/** Pill on a form row that opens a date or time picker under the row. */
export function PickerPill({
  open,
  className,
  ...props
}: ComponentProps<"button"> & { open: boolean }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      className={cn(
        "h-9 shrink-0 whitespace-nowrap rounded-xl px-3 text-sub font-medium tabular-nums transition duration-150 ease-ios active:scale-[var(--motion-scale-press)] max-[359px]:px-2",
        open ? "bg-label text-inverse" : "bg-fill hover:bg-fill/80",
        className
      )}
      {...props}
    />
  );
}

export function SearchField({
  value,
  onValueChange,
  className,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange"> & {
  value: string;
  onValueChange: (next: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button")) return;
        inputRef.current?.focus();
      }}
      className={cn(
        "flex h-11 min-w-0 cursor-text items-center gap-2 rounded-2xl px-3 transition-shadow duration-150 focus-within:ring-2 focus-within:ring-water",
        className
      )}
    >
      <MagnifyingGlass
        weight="bold"
        className="size-4 shrink-0 text-secondary"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        type="search"
        autoComplete="off"
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        className="h-full w-full min-w-0 bg-transparent text-headline outline-none placeholder:text-secondary"
        {...props}
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onValueChange("");
            inputRef.current?.focus();
          }}
          className="relative flex size-7 shrink-0 animate-pill-in items-center justify-center rounded-full bg-fill text-secondary transition duration-150 ease-ios after:absolute after:-inset-2 hover:text-label active:scale-[var(--motion-scale-press)]"
        >
          <X weight="bold" className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

/** Follows its `peer` checkbox. */
const SWITCH_TRACK =
  "relative h-8 w-13 shrink-0 rounded-full bg-fill outline-offset-2 transition-colors duration-200 after:absolute after:left-0.5 after:top-0.5 after:size-7 after:rounded-full after:bg-white after:shadow-[0_2px_6px_rgba(0,0,0,0.2)] after:transition-transform after:duration-200 after:ease-ios motion-reduce:after:transition-none peer-checked:bg-emerald-500 peer-checked:after:translate-x-5 peer-focus-visible:outline-2 peer-focus-visible:outline-water";

/** A switch on its own, for rows where the label does something else. */
export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="relative flex shrink-0 items-center py-1.5 px-1 -my-1.5 -mx-1">
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span aria-hidden="true" className={SWITCH_TRACK} />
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
      <span aria-hidden="true" className={SWITCH_TRACK} />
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
          className="absolute inset-y-1 left-1 rounded-full bg-thumb shadow-[0_2px_8px_rgba(0,0,0,0.12)] transition-transform duration-300 ease-ios motion-reduce:transition-none"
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
  min = 0,
  max,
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
  min?: number;
  max?: number;
  className?: string;
}) {
  return (
    <label
      htmlFor={id}
      className="mx-auto flex w-fit max-w-full cursor-text items-baseline justify-center gap-1.5 rounded-2xl px-2 py-1 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-water"
    >
      <span className="sr-only">{label}</span>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        required
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ width: `${Math.max(1, (value || placeholder || "").length) * 0.66 + 0.1}em` }}
        className={cn(
          "max-w-[60vw] bg-transparent text-center text-hero font-bold tabular-nums outline-none placeholder:opacity-60",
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
