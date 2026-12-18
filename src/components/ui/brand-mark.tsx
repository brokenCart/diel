import { cn } from "@/lib/utils";

type BrandMarkSize = "sm" | "md" | "lg";

const sizeClasses: Record<BrandMarkSize, string> = {
  sm: "h-8 w-8 rounded-lg",
  md: "h-9 w-9 rounded-xl",
  lg: "h-12 w-12 rounded-2xl",
};

export function BrandMark({
  size = "md",
  className,
}: {
  size?: BrandMarkSize;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden bg-zinc-950 ring-1 ring-inset ring-zinc-900/10 dark:ring-white/15",
        sizeClasses[size],
        className
      )}
    >
      <svg
        viewBox="0 0 192 192"
        fill="none"
        className="h-full w-full"
        aria-hidden="true"
      >
        <circle
          cx="96"
          cy="96"
          r="64"
          stroke="#0EA5E9"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray="320 100"
        />
        <circle
          cx="96"
          cy="96"
          r="46"
          stroke="#10B981"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray="230 80"
        />
        <circle
          cx="96"
          cy="96"
          r="28"
          stroke="#F97316"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray="140 60"
        />
        <circle cx="96" cy="96" r="10" fill="#6366F1" />
      </svg>
    </div>
  );
}
