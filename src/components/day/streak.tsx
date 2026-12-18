import { cn } from "@/lib/utils";
import { Fire } from "@/components/ui/icons";

/** Days in a row. Hidden until there is a run to speak of. */
export function Streak({ days, className }: { days: number; className?: string }) {
  if (days < 2) return null;
  return (
    <span
      className={cn(
        "inline-flex h-8 shrink-0 animate-pill-in items-center gap-1 rounded-full bg-fill pl-2 pr-3 whitespace-nowrap text-sub font-semibold tabular-nums",
        className
      )}
    >
      <Fire weight="fill" className="size-4.5 text-orange-500" aria-hidden="true" />
      {days} days
    </span>
  );
}
