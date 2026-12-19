import { SYNC_DOMAINS, LOG_SCHEMAS, type SyncDomain } from "@/lib/validators/sync";
import type { ImportSource } from "@/lib/validators/import";
import { AppleHealthParser } from "./apple-health";
import { parseCsv } from "./csv";
import { parseDielCsv } from "./diel-csv";
import { parseGpx, parseTcx } from "./gps";
import { parseHealthConnect } from "./health-connect";
import { numberRepeats } from "./ids";
import { isStravaCsv, parseStravaCsv } from "./strava";
import {
  ImportFileError,
  type ImportRecord,
  type ParseOptions,
  type ParserOutput,
} from "./types";
import { readZipEntries, type ZipEntry } from "./zip";

type ByteStream = ReadableStream<Uint8Array<ArrayBuffer>>;

export interface ParsedImport {
  source: ImportSource;
  /** Oldest first. */
  records: ImportRecord[];
  counts: Record<SyncDomain, number>;
  /** Local-independent times of the first and last entry. */
  range: { from: string; to: string } | null;
  issues: string[];
}

/** Formats other than Apple Health are read whole, so they are limited to what fits in memory. */
const MAX_TEXT_BYTES = 200 * 1024 * 1024;
const YIELD_EVERY_MS = 40;
const DAY_MS = 86_400_000;

const UNKNOWN_FILE =
  "This file is not supported. Choose an Apple Health, Health Connect, Strava, GPX, TCX, or CSV file.";

/** Decodes a stream and hands over text as it arrives, letting the page repaint in between. */
async function readText(
  stream: ByteStream,
  size: number,
  { onProgress, signal }: ParseOptions,
  onChunk: (text: string) => void
): Promise<void> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let read = 0;
  let lastYield = performance.now();
  try {
    for (;;) {
      signal?.throwIfAborted();
      const { done, value } = await reader.read();
      if (done) break;
      read += value.byteLength;
      onChunk(decoder.decode(value, { stream: true }));
      if (performance.now() - lastYield > YIELD_EVERY_MS) {
        onProgress?.(size > 0 ? Math.min(1, read / size) : 0);
        await new Promise((resolve) => setTimeout(resolve, 0));
        lastYield = performance.now();
      }
    }
    onChunk(decoder.decode());
  } finally {
    // Stops decompression when parsing ends early.
    await reader.cancel().catch(() => undefined);
  }
}

async function readAll(stream: ByteStream, size: number, options: ParseOptions): Promise<string> {
  const parts: string[] = [];
  let length = 0;
  await readText(stream, size, options, (text) => {
    length += text.length;
    if (length > MAX_TEXT_BYTES) throw new ImportFileError("This file is too large to import.");
    parts.push(text);
  });
  return parts.join("");
}

async function parseAppleHealth(
  stream: ByteStream,
  size: number,
  options: ParseOptions
): Promise<ParserOutput> {
  const parser = new AppleHealthParser(options.timezone);
  await readText(stream, size, options, (text) => parser.write(text));
  const output = parser.finish();
  if (!output) throw new ImportFileError(UNKNOWN_FILE);
  return output;
}

function parseTextFile(text: string, timezone: string): ParserOutput {
  const start = text.slice(0, 4096).trimStart();
  if (/<(\w+:)?gpx[\s>]/.test(start)) return parseGpx(text);
  if (/<(\w+:)?TrainingCenterDatabase[\s>]/.test(start)) return parseTcx(text);
  if (start.startsWith("{") || start.startsWith("[")) {
    const output = parseHealthConnect(text, timezone);
    if (!output) {
      throw new ImportFileError("No Health Connect records found in this JSON file.");
    }
    return output;
  }
  if (start.startsWith("<") || start.includes("\u0000")) throw new ImportFileError(UNKNOWN_FILE);

  const rows = parseCsv(text);
  if (rows.length === 0) throw new ImportFileError("This file is empty.");
  const header = rows[0].map((cell) => cell.trim());
  return isStravaCsv(header)
    ? parseStravaCsv([header, ...rows.slice(1)])
    : parseDielCsv(rows, timezone);
}

async function parseArchive(file: Blob, options: ParseOptions): Promise<ParserOutput> {
  const entries = (await readZipEntries(file)).filter(
    (entry) =>
      !/[\\/]$/.test(entry.name) &&
      !entry.name.startsWith("__MACOSX/") &&
      !entry.name.startsWith("__MACOSX\\")
  );
  const baseName = (entry: ZipEntry) => entry.name.split(/[\\/]/).pop()!.toLowerCase();
  const read = async (entry: ZipEntry) =>
    parseTextFile(await readAll(await entry.open(), entry.size, options), options.timezone);

  const strava = entries.find((entry) => baseName(entry) === "activities.csv");
  if (strava) return read(strava);

  // The export is named in the phone's language. A second, smaller file holds clinical records.
  const [health] = entries
    .filter((entry) => /\.xml$/.test(baseName(entry)) && !/_cda\.xml$/.test(baseName(entry)))
    .sort((a, b) => b.size - a.size);
  if (health) return parseAppleHealth(await health.open(), health.size, options);

  if (entries.some((entry) => /health_connect.*\.db$/.test(baseName(entry)))) {
    throw new ImportFileError(
      "Health Connect's own backup is a database, which is not supported. Use an app that exports JSON."
    );
  }
  const single = entries.filter((entry) => /\.(json|csv|gpx|tcx)$/.test(baseName(entry)));
  if (single.length === 1) return read(single[0]);
  throw new ImportFileError("No supported health data found in this zip file.");
}

/** Keeps entries the app accepts, oldest first, and describes what was left out. */
function finalize(output: ParserOutput): ParsedImport {
  const latest = Date.now() + DAY_MS;
  const timed: { record: ImportRecord; time: number }[] = [];
  let invalid = 0;
  for (const record of numberRepeats(output.records)) {
    const time = Date.parse(timeOf(record) ?? "");
    const valid =
      time > 0 && time <= latest && LOG_SCHEMAS[record.domain].safeParse(record.data).success;
    if (valid) timed.push({ record, time });
    else invalid += 1;
  }
  timed.sort((a, b) => a.time - b.time);

  const counts = Object.fromEntries(SYNC_DOMAINS.map((domain) => [domain, 0])) as Record<
    SyncDomain,
    number
  >;
  for (const { record } of timed) counts[record.domain] += 1;

  return {
    source: output.source,
    records: timed.map(({ record }) => record),
    counts,
    range:
      timed.length > 0
        ? {
            from: new Date(timed[0].time).toISOString(),
            to: new Date(timed[timed.length - 1].time).toISOString(),
          }
        : null,
    issues: [
      ...output.issues,
      ...(invalid > 0
        ? [`${invalid} ${invalid === 1 ? "entry" : "entries"} left out, too short or out of range`]
        : []),
    ],
  };
}

/** The time that places an entry on a day. */
function timeOf(record: ImportRecord): string | undefined {
  switch (record.domain) {
    case "water":
    case "food":
      return record.data.loggedAt;
    case "exercise":
      return record.data.startedAt;
    case "sleep":
      return record.data.wakeTime;
  }
}

/** Reads an export in the browser. The file itself is never uploaded. */
export async function parseImportFile(file: Blob, options: ParseOptions): Promise<ParsedImport> {
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  if (head.length === 0) throw new ImportFileError("This file is empty.");

  if (head[0] === 0x50 && head[1] === 0x4b) return finalize(await parseArchive(file, options));

  // Strava packs some activities as .gpx.gz and .tcx.gz.
  if (head[0] === 0x1f && head[1] === 0x8b) {
    const stream = file.stream().pipeThrough(new DecompressionStream("gzip"));
    return finalize(parseTextFile(await readAll(stream, 0, options), options.timezone));
  }
  if (new TextDecoder("latin1").decode(head.slice(8, 12)) === ".FIT") {
    throw new ImportFileError("FIT files are not supported. Export the activity as GPX or TCX.");
  }

  const start = new TextDecoder().decode(head);
  if (/<!DOCTYPE HealthData|<HealthData[\s>]/.test(start)) {
    return finalize(await parseAppleHealth(file.stream(), file.size, options));
  }
  return finalize(
    parseTextFile(await readAll(file.stream(), file.size, options), options.timezone)
  );
}
