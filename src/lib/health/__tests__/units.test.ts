import { describe, expect, it } from "vitest";
import {
  displayWeightValue,
  flOzToMl,
  formatDistance,
  formatDuration,
  formatNumber,
  formatVolume,
  formatWeight,
  kgToLb,
  kmToMeters,
  lbToKg,
  metersToKm,
  metersToMiles,
  milesToMeters,
  mlToFlOz,
} from "../units";

describe("units conversions and formatting", () => {
  it("converts ml and fl oz accurately", () => {
    expect(mlToFlOz(500)).toBeCloseTo(16.9, 1);
    expect(flOzToMl(16)).toBe(473);
  });

  it("converts kg and lb accurately", () => {
    expect(kgToLb(100)).toBeCloseTo(220.5, 1);
    expect(lbToKg(220.462)).toBeCloseTo(100, 1);
  });

  it("converts meters, km, and miles accurately", () => {
    expect(metersToKm(5000)).toBe(5);
    expect(kmToMeters(5)).toBe(5000);
    expect(metersToMiles(1609.344)).toBe(1);
    expect(milesToMeters(1)).toBe(1609);
  });

  it("formats values for metric and imperial unit systems", () => {
    expect(formatVolume(500, "metric")).toBe("500 ml");
    expect(formatVolume(500, "imperial")).toBe("16.9 fl oz");
    expect(formatWeight(75, "metric")).toBe("75 kg");
    expect(formatWeight(75, "imperial")).toBe("165.3 lb");
    expect(formatDistance(10000, "metric")).toBe("10 km");
    expect(formatDistance(1609.344, "imperial")).toBe("1 mi");
  });

  it("groups thousands in displayed numbers", () => {
    expect(formatNumber(950)).toBe("950");
    expect(formatNumber(12500)).toBe("12,500");
    expect(formatVolume(2500, "metric")).toBe("2,500 ml");
    expect(formatVolume(30000, "imperial")).toBe("1,014.4 fl oz");
    expect(formatWeight(1250, "metric")).toBe("1,250 kg");
    expect(formatWeight(1000, "imperial")).toBe("2,204.6 lb");
    expect(displayWeightValue(62.25, "metric")).toBe(62.25);
    expect(displayWeightValue(62.5, "metric")).toBe(62.5);
  });

  it("formats duration cleanly", () => {
    expect(formatDuration(0)).toBe("0m");
    expect(formatDuration(45)).toBe("45m");
    expect(formatDuration(120)).toBe("2h");
    expect(formatDuration(455)).toBe("7h 35m");
  });
});
