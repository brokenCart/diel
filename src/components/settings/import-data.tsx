"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { messageOf, sendJson } from "@/lib/api-client";
import { isValidTimezone } from "@/lib/health/reminders";
import { currentZoneId } from "@/lib/health/timezones";
import { formatNumber } from "@/lib/health/units";
import { CSV_TEMPLATE } from "@/lib/import/diel-csv";
import { parseImportFile, type ParsedImport } from "@/lib/import/parse-file";
import type { ImportJobDto } from "@/lib/types";
import { IMPORT_SOURCE_LABELS, MAX_IMPORT_BATCH } from "@/lib/validators/import";
import { SYNC_DOMAINS, type SyncDomain } from "@/lib/validators/sync";
import { useDay } from "@/components/day/day-provider";
import { ErrorNote } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Group, SwitchRow } from "@/components/ui/form";
import { CaretRight } from "@/components/ui/icons";
import { Collapsible, Reveal, ViewSwap } from "@/components/ui/motion";
import { Sheet } from "@/components/ui/sheet";

const ACCEPTED_FILES = ".zip,.xml,.json,.csv,.gpx,.tcx,.gz";

const DOMAIN_LABELS: Record<SyncDomain, string> = {
  water: "Water",
  food: "Food",
  exercise: "Exercise",
  sleep: "Sleep",
};

const SOURCES = [
  { name: "Apple Health", how: "Health app, profile photo, Export All Health Data" },
  { name: "Strava", how: "activities.csv or the zip from a Strava account export" },
  { name: "Health Connect", how: "JSON from an app that exports Health Connect records" },
  { name: "GPX or TCX", how: "One recorded workout" },
] as const;

const ALL_DOMAINS: Record<SyncDomain, boolean> = {
  water: true,
  food: true,
  exercise: true,
  sleep: true,
};

type Step =
  | { name: "choose" }
  | { name: "reading"; progress: number }
  | { name: "review"; parsed: ParsedImport }
  | { name: "importing"; done: number; total: number }
  | { name: "done"; imported: number; skipped: number };

function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function countLabel(count: number): string {
  return `${formatNumber(count)} ${count === 1 ? "entry" : "entries"}`;
}

function ProgressBar({ label, value }: { label: string; value: number }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      className="h-2 overflow-hidden rounded-full bg-fill"
    >
      <div
        className="h-full origin-left rounded-full bg-label transition-transform duration-200 ease-ios"
        style={{ transform: `scaleX(${value})` }}
      />
    </div>
  );
}

function jobDetail(job: ImportJobDto): string {
  const added = `${formatNumber(job.importedRecords)} added`;
  const skipped =
    job.skippedRecords > 0 ? `, ${formatNumber(job.skippedRecords)} skipped` : "";
  switch (job.status) {
    case "completed":
      return added + skipped;
    case "processing":
      return "In progress";
    default:
      return `Stopped early, ${added}${skipped}`;
  }
}

function RecentImports({ jobs }: { jobs: ImportJobDto[] }) {
  return (
    <Group title="Recent imports">
      {jobs.map((job) => (
        <div
          key={job.id}
          className="flex min-h-14 items-center justify-between gap-4 px-4 py-2"
        >
          <div className="min-w-0">
            <p className="truncate text-headline">{IMPORT_SOURCE_LABELS[job.source]}</p>
            <p className="text-foot tabular-nums text-secondary">{jobDetail(job)}</p>
          </div>
          <span className="shrink-0 text-sub tabular-nums text-secondary">
            {formatDay(job.createdAt)}
          </span>
        </div>
      ))}
    </Group>
  );
}

function ChooseStep({
  jobs,
  onChoose,
}: {
  jobs: ImportJobDto[];
  onChoose: () => void;
}) {
  return (
    <>
      <Button size="lg" onClick={onChoose} className="w-full">
        Choose file
      </Button>
      <Group footer="Files are read on this device. Only the entries you import are uploaded.">
        {SOURCES.map((source) => (
          <div key={source.name} className="px-4 py-2.5">
            <p className="text-headline">{source.name}</p>
            <p className="text-foot text-secondary">{source.how}</p>
          </div>
        ))}
        <a
          href={`data:text/csv;charset=utf-8,${encodeURIComponent(CSV_TEMPLATE)}`}
          download="diel-import-template.csv"
          className="group flex items-center justify-between gap-4 px-4 py-2.5 transition-colors duration-150 hover:bg-fill/60 active:bg-fill"
        >
          <span className="min-w-0">
            <span className="block text-headline">CSV</span>
            <span className="block text-foot text-secondary">Download the template</span>
          </span>
          <CaretRight
            weight="bold"
            aria-hidden="true"
            className="size-4 shrink-0 text-secondary transition-transform duration-200 ease-ios group-hover:translate-x-0.5"
          />
        </a>
      </Group>
      {jobs.length > 0 ? (
        <Reveal>
          <RecentImports jobs={jobs} />
        </Reveal>
      ) : null}
    </>
  );
}

function ReviewStep({
  parsed,
  included,
  onToggle,
  onImport,
  onChooseOther,
}: {
  parsed: ParsedImport;
  included: Record<SyncDomain, boolean>;
  onToggle: (domain: SyncDomain, next: boolean) => void;
  onImport: () => void;
  onChooseOther: () => void;
}) {
  const found = SYNC_DOMAINS.filter((domain) => parsed.counts[domain] > 0);
  const total = found.reduce(
    (sum, domain) => sum + (included[domain] ? parsed.counts[domain] : 0),
    0
  );
  return (
    <>
      <div>
        <p className="text-title font-bold">{IMPORT_SOURCE_LABELS[parsed.source]}</p>
        <p className="text-sub tabular-nums text-secondary">
          {parsed.range
            ? `${formatDay(parsed.range.from)} to ${formatDay(parsed.range.to)}`
            : "No water, food, exercise, or sleep entries found."}
        </p>
      </div>
      {found.length > 0 ? (
        <Group footer="Entries imported before are skipped. So are workouts and nights that overlap one you already logged.">
          {found.map((domain) => (
            <SwitchRow
              key={domain}
              label={DOMAIN_LABELS[domain]}
              detail={countLabel(parsed.counts[domain])}
              checked={included[domain]}
              onChange={(next) => onToggle(domain, next)}
            />
          ))}
        </Group>
      ) : null}
      {parsed.issues.length > 0 ? (
        <Group title="Left out">
          {parsed.issues.map((issue) => (
            <p key={issue} className="px-4 py-2.5 text-sub text-secondary">
              {issue}
            </p>
          ))}
        </Group>
      ) : null}
      <div className="space-y-3">
        {found.length > 0 ? (
          <Button size="lg" disabled={total === 0} onClick={onImport} className="w-full">
            {total === 0 ? "Nothing selected" : `Import ${countLabel(total)}`}
          </Button>
        ) : null}
        <Button variant="quiet" size="lg" onClick={onChooseOther} className="w-full">
          Choose another file
        </Button>
      </div>
    </>
  );
}

function ImportFlow({
  onDone,
  onBusyChange,
}: {
  onDone: () => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const { data, refresh } = useDay();
  const fileInput = useRef<HTMLInputElement>(null);
  const running = useRef<AbortController | null>(null);
  const [step, setStep] = useState<Step>({ name: "choose" });
  const [included, setIncluded] = useState(ALL_DOMAINS);
  const [jobs, setJobs] = useState<ImportJobDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  if (error && error !== lastError) setLastError(error);

  useEffect(() => {
    onBusyChange(step.name === "importing");
  }, [onBusyChange, step.name]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const res = await fetch("/api/imports", { cache: "no-store" });
        if (!res.ok) return;
        const body = (await res.json()) as { imports: ImportJobDto[] };
        if (active) setJobs(body.imports);
      } catch {
        // Offline. The list is optional, and importing reports its own error.
      }
    })();
    return () => {
      active = false;
      // Closing the sheet stops whatever is running.
      running.current?.abort();
      onBusyChange(false);
    };
  }, [onBusyChange]);

  function begin(): AbortController {
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setError(null);
    return controller;
  }

  async function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const { signal } = begin();
    setStep({ name: "reading", progress: 0 });
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const browserZone = detected ? currentZoneId(detected) : "UTC";
      const prefZone = data?.preferences.timezone;
      const timezone =
        prefZone && prefZone !== "UTC" && isValidTimezone(prefZone)
          ? prefZone
          : isValidTimezone(browserZone)
            ? browserZone
            : "UTC";
      const parsed = await parseImportFile(file, {
        timezone,
        signal,
        onProgress: (progress) => {
          if (!signal.aborted) setStep({ name: "reading", progress });
        },
      });
      if (signal.aborted) return;
      setIncluded(ALL_DOMAINS);
      setStep({ name: "review", parsed });
    } catch (err) {
      if (signal.aborted) return;
      setError(
        err instanceof Error && err.name === "ImportFileError"
          ? err.message
          : "Could not read this file. Export it again, or unzip it first."
      );
      setStep({ name: "choose" });
    }
  }

  async function handleImport(parsed: ParsedImport) {
    const { signal } = begin();
    const records = parsed.records.filter((record) => included[record.domain]);
    let jobId: string | null = null;
    let imported = 0;
    let skipped = 0;
    setStep({ name: "importing", done: 0, total: records.length });

    try {
      const created = await sendJson<{ import: ImportJobDto }>(
        "/api/imports",
        "POST",
        "Could not start the import",
        { source: parsed.source },
        signal
      );
      jobId = created.import.id;
      for (let i = 0; i < records.length; i += MAX_IMPORT_BATCH) {
        signal.throwIfAborted();
        const batch = records.slice(i, i + MAX_IMPORT_BATCH);
        const result = await sendJson<{ imported: number; skipped: number }>(
          `/api/imports/${jobId}/records`,
          "POST",
          "Could not import entries",
          { records: batch },
          signal
        );
        imported += result.imported;
        skipped += result.skipped;
        if (!signal.aborted) {
          setStep({ name: "importing", done: i + batch.length, total: records.length });
        }
      }
      signal.throwIfAborted();
      await sendJson(
        `/api/imports/${jobId}`,
        "PATCH",
        "Could not finish the import",
        { status: "completed" },
        signal
      );
      if (!signal.aborted) setStep({ name: "done", imported, skipped });
    } catch (err) {
      const message = signal.aborted
        ? "Closed before it finished"
        : messageOf(err, "Could not import entries");
      if (jobId) {
        void sendJson(`/api/imports/${jobId}`, "PATCH", message, {
          status: "failed",
          errorMessage: message,
        }).catch(() => undefined);
      }
      if (!signal.aborted) {
        setError(
          imported > 0
            ? `${message}. ${countLabel(imported)} added so far. Import again to continue.`
            : message
        );
        setStep({ name: "review", parsed });
      }
    } finally {
      if (imported > 0) void refresh();
    }
  }

  const choose = () => fileInput.current?.click();

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-1">
      <input
        ref={fileInput}
        type="file"
        accept={ACCEPTED_FILES}
        aria-label="File to import"
        onChange={(e) => void handleFile(e)}
        className="hidden"
      />
      <Collapsible open={Boolean(error)}>
        <div className="pb-5">{lastError ? <ErrorNote>{lastError}</ErrorNote> : null}</div>
      </Collapsible>
      <ViewSwap
        swapKey={step.name}
        direction={step.name === "choose" ? "back" : "forward"}
        className="space-y-5"
      >
        {step.name === "choose" ? (
          <ChooseStep jobs={jobs} onChoose={choose} />
        ) : step.name === "reading" ? (
          <div className="space-y-3 py-6">
            <p className="text-headline font-semibold">Reading file</p>
            <ProgressBar label="Reading file" value={step.progress} />
            <p className="text-sub text-secondary">
              Large Apple Health exports can take a few minutes.
            </p>
          </div>
        ) : step.name === "review" ? (
          <ReviewStep
            parsed={step.parsed}
            included={included}
            onToggle={(domain, next) =>
              setIncluded((prev) => ({ ...prev, [domain]: next }))
            }
            onImport={() => void handleImport(step.parsed)}
            onChooseOther={choose}
          />
        ) : step.name === "importing" ? (
          <div className="space-y-3 py-6">
            <p className="text-headline font-semibold tabular-nums">
              {formatNumber(step.done)} of {countLabel(step.total)}
            </p>
            <ProgressBar label="Importing" value={step.done / step.total} />
            <p className="text-sub text-secondary">Keep this open until it finishes.</p>
          </div>
        ) : (
          <>
            <div className="py-4 text-center" role="status">
              <p className="text-title font-bold tabular-nums">
                {countLabel(step.imported)} added
              </p>
              {step.skipped > 0 ? (
                <p className="text-sub tabular-nums text-secondary">
                  {formatNumber(step.skipped)} skipped
                </p>
              ) : null}
            </div>
            <Button size="lg" onClick={onDone} className="w-full">
              Done
            </Button>
          </>
        )}
      </ViewSwap>
    </div>
  );
}

/** Settings row that opens the import sheet. */
export function ImportRow({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex h-12 w-full items-center justify-between px-4 text-headline transition-colors duration-150 hover:bg-fill/60 active:bg-fill"
    >
      Import data
      <CaretRight
        weight="bold"
        aria-hidden="true"
        className="size-4 text-secondary transition-transform duration-200 ease-ios group-hover:translate-x-0.5"
      />
    </button>
  );
}

export function ImportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Sheet
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      title="Import data"
    >
      {open ? <ImportFlow onDone={onClose} onBusyChange={setBusy} /> : null}
    </Sheet>
  );
}
