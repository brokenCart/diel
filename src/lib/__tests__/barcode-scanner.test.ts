import { describe, expect, it } from "vitest";
import { decodeBarcodeFromRgba } from "@/lib/barcode-scanner";

const L_CODES = [
  "0001101",
  "0011001",
  "0010011",
  "0111101",
  "0100011",
  "0110001",
  "0101111",
  "0111011",
  "0110111",
  "0001011",
];

const FIRST_DIGIT_PARITY = [
  "LLLLLL",
  "LLGLGG",
  "LLGGLG",
  "LLGGGL",
  "LGLLGG",
  "LGGLLG",
  "LGGGLL",
  "LGLGLG",
  "LGLGGL",
  "LGGLGL",
];

function invertBits(bits: string): string {
  return [...bits].map((b) => (b === "0" ? "1" : "0")).join("");
}

function reverseBits(bits: string): string {
  return [...bits].reverse().join("");
}

function renderEan13Rgba(code: string, moduleWidth = 3, height = 100) {
  const digits = [...code].map(Number);
  const parity = FIRST_DIGIT_PARITY[digits[0]];
  let pattern = "0000000000101"; // quiet zone + start guard

  for (let i = 0; i < 6; i += 1) {
    const l = L_CODES[digits[i + 1]];
    pattern += parity[i] === "L" ? l : reverseBits(invertBits(l));
  }
  pattern += "01010"; // center guard
  for (let i = 7; i < 13; i += 1) {
    pattern += invertBits(L_CODES[digits[i]]);
  }
  pattern += "1010000000000"; // end guard + quiet zone

  const width = pattern.length * moduleWidth;
  const rgba = new Uint8ClampedArray(width * height * 4);

  for (let x = 0; x < width; x += 1) {
    const moduleIndex = Math.floor(x / moduleWidth);
    const channel = pattern[moduleIndex] === "1" ? 0 : 255;
    for (let y = 0; y < height; y += 1) {
      const idx = (y * width + x) * 4;
      rgba[idx] = channel;
      rgba[idx + 1] = channel;
      rgba[idx + 2] = channel;
      rgba[idx + 3] = 255;
    }
  }

  return { rgba, width, height };
}

describe("barcode-scanner", () => {
  it("decodes a valid EAN-13 barcode from an RGBA buffer", () => {
    const { rgba, width, height } = renderEan13Rgba("4006381333931");
    expect(decodeBarcodeFromRgba(rgba, width, height)).toBe("4006381333931");
  });

  it("returns null for a blank white image", () => {
    const width = 200;
    const height = 80;
    const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
    expect(decodeBarcodeFromRgba(rgba, width, height)).toBeNull();
  });
});
