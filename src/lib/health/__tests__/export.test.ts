import { describe, expect, it } from "vitest";
import { sanitizeCsvCell, toCsv } from "../export";

describe("CSV export and formula injection protection", () => {
  it("neutralizes dangerous formula prefixes", () => {
    expect(sanitizeCsvCell("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvCell("+cmd")).toBe("'+cmd");
    expect(sanitizeCsvCell("-1+1")).toBe("'-1+1");
    expect(sanitizeCsvCell("@HYPERLINK")).toBe("'@HYPERLINK");
    expect(sanitizeCsvCell("\n=1+1")).toBe('"\'\n=1+1"');
    expect(sanitizeCsvCell("  =SUM(A1:A2)")).toBe("'  =SUM(A1:A2)");
    expect(sanitizeCsvCell("\t+cmd")).toBe("'\t+cmd");
  });

  it("quotes commas, quotes, and newlines properly", () => {
    expect(sanitizeCsvCell('Oats, "warm"')).toBe('"Oats, ""warm"""');
    expect(sanitizeCsvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("formats full CSV with headers", () => {
    const csv = toCsv(
      [{ name: "Lunch, Salad", notes: "=1+1" }],
      [
        { header: "Name", accessor: (r) => r.name },
        { header: "Notes", accessor: (r) => r.notes },
      ]
    );
    expect(csv).toBe('Name,Notes\n"Lunch, Salad",\'=1+1');
  });
});
