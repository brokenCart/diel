"use client";

import type { ReactNode } from "react";
import type { DashboardResponseDto } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ErrorNote } from "@/components/ui/alert";
import type { Domain } from "@/components/ui/icons";
import { useDay } from "./day-provider";
import { ScreenHeader } from "./screen-header";
import { WeekStrip } from "./week-strip";

/** Shared frame for every day-based screen: title, week, errors, loading. */
export function Screen({
  title,
  domain,
  children,
}: {
  title?: string;
  domain?: Domain;
  children: (data: DashboardResponseDto) => ReactNode;
}) {
  const { data, error, refresh, switching } = useDay();
  return (
    <div className="space-y-5">
      <ScreenHeader title={title} />
      {error ? <ErrorNote onRetry={refresh}>{error}</ErrorNote> : null}
      {data ? (
        <>
          <WeekStrip domain={domain} />
          <div
            aria-busy={switching}
            className={cn(
              "transition-opacity duration-200",
              switching ? "opacity-50" : ""
            )}
          >
            {children(data)}
          </div>
        </>
      ) : error ? null : (
        <div aria-busy="true" aria-label="Loading" className="space-y-4">
          <div className="h-24 animate-pulse rounded-card bg-fill" />
          <div className="h-60 animate-pulse rounded-card bg-fill" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-48 animate-pulse rounded-card bg-fill" />
            <div className="h-48 animate-pulse rounded-card bg-fill" />
          </div>
        </div>
      )}
    </div>
  );
}
