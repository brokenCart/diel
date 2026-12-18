"use client";

import { useState, type ReactNode } from "react";
import type { DashboardResponseDto } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ErrorNote } from "@/components/ui/alert";
import type { Domain } from "@/components/ui/icons";
import { FlowItem, PageTransition, Reveal } from "@/components/ui/motion";
import { useDay } from "./day-provider";
import { ScreenHeader } from "./screen-header";
import { SyncBanner } from "./sync-banner";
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
  const [hadSkeleton] = useState(() => !data);
  const content = data ? (
    <div className="space-y-5">
      <FlowItem index={1}>
        <WeekStrip domain={domain} />
      </FlowItem>
      <div
        aria-busy={switching}
        className={cn(
          "transition-opacity duration-200 ease-ios",
          switching ? "opacity-55" : "opacity-100"
        )}
      >
        {children(data)}
      </div>
    </div>
  ) : null;

  return (
    <PageTransition>
      <div className="space-y-5">
        <ScreenHeader title={title} />
        {data ? <SyncBanner /> : null}
        {error ? <ErrorNote onRetry={refresh}>{error}</ErrorNote> : null}
        {content ? (
          hadSkeleton ? <Reveal>{content}</Reveal> : content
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
    </PageTransition>
  );
}
