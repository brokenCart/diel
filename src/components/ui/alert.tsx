import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { WarningCircle } from "./icons";

export function ErrorNote({
  children,
  onRetry,
  action,
  className,
}: {
  children: ReactNode;
  onRetry?: () => void;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex animate-view-in items-center gap-3 rounded-2xl bg-destructive/10 py-3 pl-4 pr-3 text-sub font-medium text-destructive",
        className
      )}
    >
      <WarningCircle weight="fill" className="size-5 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">{children}</span>
      {action ? (
        action
      ) : onRetry ? (
        <Button
          onClick={onRetry}
          className="h-9 bg-destructive text-inverse hover:opacity-90"
        >
          Retry
        </Button>
      ) : null}
    </div>
  );
}
