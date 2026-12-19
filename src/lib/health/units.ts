export type UnitSystem = "metric" | "imperial";

const ML_PER_FL_OZ = 29.5735295625;
const LB_PER_KG = 2.20462262185;
const METERS_PER_MILE = 1609.344;

export function mlToFlOz(ml: number): number {
  return Math.round((ml / ML_PER_FL_OZ) * 10) / 10;
}

export function flOzToMl(flOz: number): number {
  return Math.round(flOz * ML_PER_FL_OZ);
}

export function kgToLb(kg: number): number {
  return Math.round(kg * LB_PER_KG * 10) / 10;
}

export function lbToKg(lb: number): number {
  return Math.round((lb / LB_PER_KG) * 100) / 100;
}

export function metersToKm(meters: number): number {
  return Math.round((meters / 1000) * 100) / 100;
}

export function kmToMeters(km: number): number {
  return Math.round(km * 1000);
}

export function metersToMiles(meters: number): number {
  return Math.round((meters / METERS_PER_MILE) * 100) / 100;
}

export function milesToMeters(miles: number): number {
  return Math.round(miles * METERS_PER_MILE);
}

export function volumeUnit(unitSystem: UnitSystem): string {
  return unitSystem === "imperial" ? "fl oz" : "ml";
}

export function weightUnit(unitSystem: UnitSystem): string {
  return unitSystem === "imperial" ? "lb" : "kg";
}

export function distanceUnit(unitSystem: UnitSystem): string {
  return unitSystem === "imperial" ? "mi" : "km";
}

/** Groups thousands for display: 2500 becomes "2,500". */
export function formatNumber(value: number): string {
  return value.toLocaleString("en-US");
}

export function formatVolume(ml: number, unitSystem: UnitSystem): string {
  if (unitSystem === "imperial") {
    return `${formatNumber(mlToFlOz(ml))} fl oz`;
  }
  return `${formatNumber(Math.round(ml))} ml`;
}

export function displayVolumeValue(ml: number, unitSystem: UnitSystem): number {
  return unitSystem === "imperial" ? mlToFlOz(ml) : Math.round(ml);
}

export function toCanonicalVolumeMl(value: number, unitSystem: UnitSystem): number {
  return unitSystem === "imperial" ? flOzToMl(value) : Math.round(value);
}

export function formatWeight(kg: number, unitSystem: UnitSystem): string {
  if (unitSystem === "imperial") {
    return `${formatNumber(kgToLb(kg))} lb`;
  }
  return `${formatNumber(Math.round(kg * 10) / 10)} kg`;
}

export function displayWeightValue(kg: number, unitSystem: UnitSystem): number {
  return unitSystem === "imperial" ? kgToLb(kg) : Math.round(kg * 100) / 100;
}

export function toCanonicalWeightKg(value: number, unitSystem: UnitSystem): number {
  return unitSystem === "imperial" ? lbToKg(value) : Math.round(value * 100) / 100;
}

export function formatDistance(meters: number, unitSystem: UnitSystem): string {
  if (unitSystem === "imperial") {
    return `${metersToMiles(meters)} mi`;
  }
  return `${metersToKm(meters)} km`;
}

export function displayDistanceValue(meters: number, unitSystem: UnitSystem): number {
  return unitSystem === "imperial" ? metersToMiles(meters) : metersToKm(meters);
}

export function toCanonicalDistanceMeters(value: number, unitSystem: UnitSystem): number {
  return unitSystem === "imperial" ? milesToMeters(value) : kmToMeters(value);
}

export function formatDuration(minutes: number): string {
  const safeMinutes = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safeMinutes / 60);
  const mins = safeMinutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}
