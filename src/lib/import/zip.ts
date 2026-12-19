import { ImportFileError } from "./types";

export interface ZipEntry {
  name: string;
  /** Size once unpacked. */
  size: number;
  open: () => Promise<ReadableStream<Uint8Array<ArrayBuffer>>>;
}

const END_SIGNATURE = 0x06054b50;
const ZIP64_END_SIGNATURE = 0x06064b50;
const ZIP64_LOCATOR_SIGNATURE = 0x07064b50;
const ENTRY_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const MAX_U32 = 0xffffffff;
const MAX_DIRECTORY_BYTES = 64 * 1024 * 1024;

const damaged = () => new ImportFileError("This zip file is damaged. Export it again.");

async function viewOf(file: Blob, start: number, length: number): Promise<DataView> {
  return new DataView(await file.slice(start, start + length).arrayBuffer());
}

async function findDirectory(file: Blob): Promise<{ offset: number; size: number }> {
  // The end record is the last thing in the file, before a comment of up to 65,535 bytes.
  const tailStart = Math.max(0, file.size - 65_557);
  const tail = await viewOf(file, tailStart, file.size - tailStart);
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) !== END_SIGNATURE) continue;
    const commentLength = tail.getUint16(i + 20, true);
    if (i + 22 + commentLength !== tail.byteLength) continue;
    const size = tail.getUint32(i + 12, true);
    const offset = tail.getUint32(i + 16, true);
    if (size !== MAX_U32 && offset !== MAX_U32) return { offset, size };

    if (i < 20 || tail.getUint32(i - 20, true) !== ZIP64_LOCATOR_SIGNATURE) throw damaged();
    const locatorOffset = Number(tail.getBigUint64(i - 12, true));
    if (locatorOffset < 0 || locatorOffset + 56 > file.size) throw damaged();
    const end = await viewOf(file, locatorOffset, 56);
    if (end.byteLength < 56 || end.getUint32(0, true) !== ZIP64_END_SIGNATURE) throw damaged();
    return {
      size: Number(end.getBigUint64(40, true)),
      offset: Number(end.getBigUint64(48, true)),
    };
  }
  throw damaged();
}

/** 64-bit sizes and offset, stored in an extra field when they do not fit in 32 bits. */
function readZip64(
  directory: DataView,
  start: number,
  length: number,
  values: { size: number; packed: number; offset: number }
) {
  for (let i = start; i + 4 <= start + length; ) {
    const id = directory.getUint16(i, true);
    const end = i + 4 + directory.getUint16(i + 2, true);
    if (end > start + length) throw damaged();
    if (id === 1) {
      let at = i + 4;
      for (const key of ["size", "packed", "offset"] as const) {
        if (values[key] !== MAX_U32) continue;
        if (at + 8 > end) throw damaged();
        values[key] = Number(directory.getBigUint64(at, true));
        at += 8;
      }
      return;
    }
    i = end;
  }
}

async function openEntry(
  file: Blob,
  entry: { method: number; packed: number; offset: number; encrypted: boolean }
): Promise<ReadableStream<Uint8Array<ArrayBuffer>>> {
  if (entry.encrypted) throw new ImportFileError("This zip file has a password. Unzip it first.");
  if (entry.offset < 0 || entry.offset + 30 > file.size) throw damaged();
  const header = await viewOf(file, entry.offset, 30);
  if (header.byteLength < 30 || header.getUint32(0, true) !== LOCAL_SIGNATURE) throw damaged();
  const start =
    entry.offset + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  if (entry.packed < 0 || start + entry.packed > file.size) throw damaged();
  const packed = file.slice(start, start + entry.packed).stream();
  if (entry.method === 0) return packed;
  if (entry.method === 8) return packed.pipeThrough(new DecompressionStream("deflate-raw"));
  throw new ImportFileError("This zip file uses an unsupported format. Unzip it first.");
}

/** Lists the files in a zip without reading them. */
export async function readZipEntries(file: Blob): Promise<ZipEntry[]> {
  const { offset, size } = await findDirectory(file);
  if (offset < 0 || size < 0 || size > MAX_DIRECTORY_BYTES || offset + size > file.size) {
    throw damaged();
  }
  const directory = await viewOf(file, offset, size);
  const decoder = new TextDecoder();
  const entries: ZipEntry[] = [];

  for (let i = 0; i + 46 <= directory.byteLength; ) {
    if (directory.getUint32(i, true) !== ENTRY_SIGNATURE) break;
    const nameLength = directory.getUint16(i + 28, true);
    const extraLength = directory.getUint16(i + 30, true);
    const commentLength = directory.getUint16(i + 32, true);
    const end = i + 46 + nameLength + extraLength + commentLength;
    if (end > directory.byteLength) throw damaged();

    const values = {
      packed: directory.getUint32(i + 20, true),
      size: directory.getUint32(i + 24, true),
      offset: directory.getUint32(i + 42, true),
    };
    readZip64(directory, i + 46 + nameLength, extraLength, values);
    const encrypted = (directory.getUint16(i + 8, true) & 1) === 1;
    const method = directory.getUint16(i + 10, true);
    entries.push({
      name: decoder.decode(new Uint8Array(directory.buffer, i + 46, nameLength)),
      size: values.size,
      open: () =>
        openEntry(file, { method, encrypted, packed: values.packed, offset: values.offset }),
    });
    i = end;
  }
  return entries;
}
