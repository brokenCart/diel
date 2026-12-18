import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const variants = {
  primary: "bg-label text-inverse",
  quiet: "bg-fill text-label",
  destructive: "bg-destructive/12 text-destructive",
} as const;

const sizes = {
  md: "h-10 px-4 text-sub",
  lg: "h-13 px-6 text-headline",
} as const;

export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
  className?: string;
} = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition duration-150 ease-ios hover:opacity-90 active:scale-[var(--motion-scale-press)] disabled:opacity-40 disabled:hover:opacity-40 disabled:active:scale-100",
    variants[variant],
    sizes[size],
    className
  );
}

export function Button({
  variant,
  size,
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
}) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, className })}
      {...props}
    />
  );
}
