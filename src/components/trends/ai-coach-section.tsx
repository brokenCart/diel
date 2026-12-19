"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { messageOf, sendJson } from "@/lib/api-client";
import { formatReadableDate } from "@/lib/health/dates";
import type {
  AiInsightDto,
  AiInsightsResponseDto,
  AiInsightType,
  AiProvider,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { ErrorNote } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CaretDown, Sparkle, X } from "@/components/ui/icons";
import { Collapsible } from "@/components/ui/motion";

const TYPE_LABELS: Record<AiInsightType, string> = {
  weekly_summary: "Weekly summary",
  anomaly: "Anomaly",
  habit: "Habit",
};

const TYPE_ORDER: AiInsightType[] = ["weekly_summary", "anomaly", "habit"];

const TYPE_CLASSES: Record<AiInsightType, string> = {
  weekly_summary: "bg-sky-500/15 text-water",
  anomaly: "bg-orange-500/15 text-exercise",
  habit: "bg-emerald-500/15 text-food",
};

const PROVIDER_LABELS: Record<AiProvider, string> = {
  gemini: "Gemini",
  openai: "OpenAI",
  anthropic: "Anthropic",
};

function InsightCard({
  insight,
  onDismiss,
}: {
  insight: AiInsightDto;
  onDismiss: (id: string) => void;
}) {
  return (
    <article className="flex flex-col justify-between gap-3 rounded-card bg-surface p-5">
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-cap font-semibold",
                TYPE_CLASSES[insight.insightType]
              )}
            >
              {TYPE_LABELS[insight.insightType]}
            </span>
            <span className="text-cap tabular-nums text-secondary">
              {formatReadableDate(insight.periodStart)} to{" "}
              {formatReadableDate(insight.periodEnd)}
            </span>
          </div>
          <button
            type="button"
            aria-label={`Dismiss ${insight.title}`}
            onClick={() => onDismiss(insight.id)}
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-fill text-secondary transition duration-150 ease-ios hover:text-label active:scale-90"
          >
            <X weight="bold" className="size-3.5" aria-hidden="true" />
          </button>
        </div>

        <h3 className="text-headline font-semibold">{insight.title}</h3>
        <p className="text-sub text-secondary">{insight.summary}</p>

        {insight.highlights.length > 0 ? (
          <ul className="space-y-1.5 pt-0.5">
            {insight.highlights.map((line, index) => (
              <li
                key={`${insight.id}-${index}`}
                className="flex items-start gap-2 text-foot tabular-nums text-label"
              >
                <span
                  aria-hidden="true"
                  className="mt-1.5 size-1.5 shrink-0 rounded-full bg-secondary"
                />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <p className="text-cap text-secondary">
        {PROVIDER_LABELS[insight.provider] ?? insight.provider}
      </p>
    </article>
  );
}

export function AiCoachSection({ anchorDate }: { anchorDate: string }) {
  const [insights, setInsights] = useState<AiInsightDto[]>([]);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [offline, setOffline] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadKey, setLoadKey] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  if (error && error !== lastError) setLastError(error);
  // Only a failed review can be retried here. Retrying a dismissal would bill a new review.
  const [canRetry, setCanRetry] = useState(false);
  const [showPrevious, setShowPrevious] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/ai/insights", { cache: "no-store" });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          if (active) {
            setOffline(false);
            setLoadError(body.error || "Could not load Health Coach reviews");
          }
          return;
        }
        const body = (await res.json()) as AiInsightsResponseDto;
        if (active) {
          setInsights(body.insights);
          setConfigured(body.configured);
          setOffline(false);
          setLoadError(null);
        }
      } catch {
        if (active) {
          setOffline(true);
          setLoadError(null);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [loadKey]);

  async function handleGenerate() {
    setGenerating(true);
    setCanRetry(true);
    setError(null);
    try {
      const tzOffset = new Date().getTimezoneOffset();
      const res = await fetch("/api/ai/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date: anchorDate, tzOffset }),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<{
        insights: AiInsightDto[];
        error: string;
      }>;
      if (!res.ok) {
        if (res.status === 422) {
          setConfigured(false);
          setCanRetry(false);
        }
        throw new Error(body.error || "Could not generate review");
      }
      setInsights((prev) => [...(body.insights ?? []), ...prev]);
      setOffline(false);
    } catch (err) {
      setError(
        err instanceof TypeError
          ? "Could not generate review. Check your connection."
          : messageOf(err, "Could not generate review")
      );
    } finally {
      setGenerating(false);
    }
  }

  async function handleDismiss(id: string) {
    const before = insights;
    setCanRetry(false);
    setError(null);
    setInsights((prev) => prev.filter((item) => item.id !== id));
    try {
      await sendJson(
        `/api/ai/insights/${id}`,
        "DELETE",
        "Could not dismiss insight"
      );
    } catch (err) {
      setInsights((prev) => {
        const kept = new Set([...prev.map((item) => item.id), id]);
        const known = new Set(before.map((item) => item.id));
        return [
          ...prev.filter((item) => !known.has(item.id)),
          ...before.filter((item) => kept.has(item.id)),
        ];
      });
      setError(messageOf(err, "Could not dismiss insight"));
    }
  }

  // Insights from one review are saved together and share a timestamp.
  const latest = insights
    .filter((item) => item.createdAt === insights[0].createdAt)
    .sort((a, b) => TYPE_ORDER.indexOf(a.insightType) - TYPE_ORDER.indexOf(b.insightType));
  const previous = insights.filter((item) => item.createdAt !== insights[0].createdAt);

  return (
    <section aria-label="Health Coach" className="space-y-3">
      <div className="flex items-center justify-between gap-3 px-1">
        <h2 className="text-title font-bold">Health Coach</h2>
        {configured && !offline ? (
          <Button
            variant="quiet"
            disabled={generating}
            onClick={() => void handleGenerate()}
          >
            <Sparkle weight="fill" className="size-4" aria-hidden="true" />
            {generating
              ? "Generating"
              : latest.length > 0
                ? "Refresh"
                : "Generate review"}
          </Button>
        ) : null}
      </div>

      <Collapsible open={Boolean(error)}>
        {lastError ? (
          <ErrorNote onRetry={canRetry ? () => void handleGenerate() : undefined}>
            {lastError}
          </ErrorNote>
        ) : null}
      </Collapsible>

      {loadError && insights.length === 0 ? (
        <ErrorNote
          onRetry={() => {
            setLoadError(null);
            setLoadKey((k) => k + 1);
          }}
        >
          {loadError}
        </ErrorNote>
      ) : offline && insights.length === 0 ? (
        <div className="rounded-card bg-surface px-5 py-6 text-center text-sub text-secondary">
          Connect to generate a review.
        </div>
      ) : configured === null && insights.length === 0 ? (
        <div aria-busy="true" aria-label="Loading Health Coach" className="h-24 animate-pulse rounded-card bg-fill" />
      ) : configured === false ? (
        <div className="flex flex-col items-center gap-3 rounded-card bg-surface px-5 py-6 text-center">
          <p className="text-sub text-secondary">
            Add your own API key in Settings to generate weekly reviews.
          </p>
          <Link
            href="/settings"
            className="inline-flex h-10 items-center justify-center rounded-full bg-fill px-4 text-sub font-semibold text-label transition duration-150 ease-ios hover:opacity-85 active:scale-[var(--motion-scale-press)]"
          >
            Open Settings
          </Link>
        </div>
      ) : latest.length === 0 ? (
        <div className="rounded-card bg-surface px-5 py-6 text-center text-sub text-secondary">
          No reviews yet. Generate a review of the last 7 days.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-3 xl:gap-5">
          {latest.map((insight) => (
            <InsightCard
              key={insight.id}
              insight={insight}
              onDismiss={(id) => void handleDismiss(id)}
            />
          ))}
        </div>
      )}

      {previous.length > 0 ? (
        <div className="space-y-3">
          <button
            type="button"
            aria-expanded={showPrevious}
            onClick={() => setShowPrevious((prev) => !prev)}
            className="flex items-center gap-1.5 px-1 text-sub font-semibold text-secondary transition duration-150 ease-ios hover:text-label active:scale-95"
          >
            Previous reviews ({previous.length})
            <CaretDown
              weight="bold"
              aria-hidden="true"
              className={cn(
                "size-4 transition-transform duration-200 ease-ios",
                showPrevious ? "rotate-180" : ""
              )}
            />
          </button>
          <Collapsible open={showPrevious}>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-4 xl:grid-cols-3 xl:gap-5">
              {previous.map((insight) => (
                <InsightCard
                  key={insight.id}
                  insight={insight}
                  onDismiss={(id) => void handleDismiss(id)}
                />
              ))}
            </div>
          </Collapsible>
        </div>
      ) : null}
    </section>
  );
}
