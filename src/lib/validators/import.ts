import { z } from "zod";
import { SYNC_DOMAINS } from "./sync";

export const IMPORT_SOURCES = [
  "apple_health",
  "health_connect",
  "strava",
  "gpx",
  "tcx",
  "csv",
] as const;
export type ImportSource = (typeof IMPORT_SOURCES)[number];

export const IMPORT_SOURCE_LABELS: Record<ImportSource, string> = {
  apple_health: "Apple Health",
  health_connect: "Health Connect",
  strava: "Strava",
  gpx: "GPX",
  tcx: "TCX",
  csv: "CSV",
};

/** Largest batch a client sends and the server accepts. */
export const MAX_IMPORT_BATCH = 250;

export const createImportSchema = z.object({ source: z.enum(IMPORT_SOURCES) });

/** `data` is checked per entry with `LOG_SCHEMAS`, so one bad entry does not fail the batch. */
export const importBatchSchema = z.object({
  records: z
    .array(
      z.object({
        domain: z.enum(SYNC_DOMAINS),
        externalId: z.string().min(1).max(200),
        data: z.unknown(),
      })
    )
    .min(1)
    .max(MAX_IMPORT_BATCH),
});

export type ImportBatchRecord = z.output<typeof importBatchSchema>["records"][number];

export const finishImportSchema = z.object({
  status: z.enum(["completed", "failed"]),
  errorMessage: z.string().trim().max(300).optional(),
});
