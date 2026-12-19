"use client";

import { useState, type ReactNode } from "react";
import type { DashboardResponseDto } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ErrorNote } from "@/components/ui/alert";
import type { Domain } from "@/components/ui/icons";
import { PageTransition, Reveal } from "@/components/ui/motion";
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
  const { data, error, refresh, switching, sync } = useDay();
  const [hadSkeleton] = useState(() => !data);
  const content = data ? (
    <div
      aria-busy={switching}
      className={cn(
        "transition-opacity duration-200 ease-ios",
        switching ? "opacity-55" : "opacity-100"
      )}
    >
      {children(data)}
    </div>
  ) : null;
  const signedOut = !data && sync.status === "signed-out";

  return (
    <PageTransition>
      <div className="space-y-4 sm:space-y-5">
        <ScreenHeader
          title={title}
          strip={data || !error ? <WeekStrip domain={domain} /> : undefined}
        />
        {data ? <SyncBanner /> : null}
        {error ? (
          <ErrorNote
            onRetry={signedOut ? undefined : refresh}
            action={
              signedOut ? (
                <a
                  href="/login"
                  className="inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-destructive px-4 text-sub font-semibold text-inverse transition duration-150 ease-ios hover:opacity-90 active:scale-[var(--motion-scale-press)]"
                >
                  Sign in
                </a>
              ) : undefined
            }
          >
            {error}
          </ErrorNote>
        ) : null}
        {content ? (
          hadSkeleton ? <Reveal>{content}</Reveal> : content
        ) : error ? null : (
          <div
            aria-busy="true"
            aria-label="Loading"
            className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_20.5rem] 2xl:grid-cols-[minmax(0,1fr)_24rem]"
          >
            <div className="space-y-4">
              <div className="h-56 animate-pulse rounded-card bg-fill" />
              <div className="grid grid-cols-2 gap-3 lg:gap-4">
                <div className="h-56 animate-pulse rounded-card bg-fill" />
                <div className="h-56 animate-pulse rounded-card bg-fill" />
              </div>
            </div>
            <div className="h-72 animate-pulse rounded-card bg-fill" />
          </div>
        )}
      </div>
    </PageTransition>
  );
}
