import type { z } from "zod";
import type { LOG_SCHEMAS, SyncDomain } from "@/lib/validators/sync";
import type { ImportSource } from "@/lib/validators/import";

/** One entry read from a file. `externalId` is stable, so importing again adds nothing. */
export type ImportRecord = {
  [D in SyncDomain]: {
    domain: D;
    externalId: string;
    data: z.input<(typeof LOG_SCHEMAS)[D]>;
  };
}[SyncDomain];

export interface ParserOutput {
  source: ImportSource;
  records: ImportRecord[];
  /** Problems with single entries, worded for the person importing. */
  issues: string[];
}

export interface ParseOptions {
  timezone: string;
  /** Called with 0 to 1 as the file is read. */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

/** The file cannot be imported. The message is shown as is. */
export class ImportFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImportFileError";
  }
}
