const FORMULA_PREFIX_CHARS = new Set(["=", "+", "-", "@", "\t", "\r", "\n"]);

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  const trimmed = str.trimStart();
  if (
    str.length > 0 &&
    (FORMULA_PREFIX_CHARS.has(str[0]) ||
      (trimmed.length > 0 && FORMULA_PREFIX_CHARS.has(trimmed[0])))
  ) {
    str = `'${str}`;
  }
  if (str.includes('"') || str.includes(",") || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface CsvColumn<T> {
  header: string;
  accessor: (row: T) => unknown;
}

export function toCsv<T>(rows: readonly T[], columns: readonly CsvColumn<T>[]): string {
  const headerLine = columns.map((col) => sanitizeCsvCell(col.header)).join(",");
  const dataLines = rows.map((row) =>
    columns.map((col) => sanitizeCsvCell(col.accessor(row))).join(",")
  );
  return [headerLine, ...dataLines].join("\n");
}
