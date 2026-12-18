export interface TimezoneOption {
  id: string;
  city: string;
  region: string;
  /** "India Standard Time" */
  name: string;
  /** "GMT+5:30" */
  offset: string;
}

/** Browsers still list some zones under names that are no longer used. */
const RENAMED: Record<string, string> = {
  "America/Godthab": "America/Nuuk",
  "Asia/Calcutta": "Asia/Kolkata",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Rangoon": "Asia/Yangon",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Atlantic/Faeroe": "Atlantic/Faroe",
  "Europe/Kiev": "Europe/Kyiv",
};

export function currentZoneId(id: string): string {
  return RENAMED[id] ?? id;
}

function zonePart(id: string, style: "long" | "shortOffset", now: Date): string {
  return (
    new Intl.DateTimeFormat("en-US", { timeZone: id, timeZoneName: style })
      .formatToParts(now)
      .find((part) => part.type === "timeZoneName")?.value ?? ""
  );
}

function describeZone(id: string, now: Date): TimezoneOption | null {
  const segments = id.replaceAll("_", " ").split("/");
  try {
    return {
      id,
      city: segments[segments.length - 1],
      region: segments.length > 1 ? segments[0] : "",
      name: zonePart(id, "long", now),
      offset: zonePart(id, "shortOffset", now),
    };
  } catch {
    // Not a zone this browser knows.
    return null;
  }
}

/** Every zone by city name. `extra` adds zones the browser does not list. */
export function listTimezones(now: Date, extra: string[] = []): TimezoneOption[] {
  const ids = ["UTC", ...extra, ...Intl.supportedValuesOf("timeZone")].map(currentZoneId);
  return [...new Set(ids)]
    .map((id) => describeZone(id, now))
    .filter((zone) => zone !== null)
    .sort((a, b) => a.city.localeCompare(b.city));
}

/** Matches city, region, zone name, and offset. Whole words come first, then cities. */
export function searchTimezones(zones: TimezoneOption[], query: string): TimezoneOption[] {
  const text = query.trim().toLowerCase().replaceAll("_", " ");
  if (!text) return zones;
  const words = text.split(/\s+/);
  const rank = (zone: TimezoneOption) => {
    if (` ${zone.city} ${zone.name} `.toLowerCase().includes(` ${text} `)) return 0;
    return zone.city.toLowerCase().startsWith(text) ? 1 : 2;
  };
  return zones
    .filter((zone) => {
      const haystack =
        `${zone.id.replaceAll("_", " ")} ${zone.city} ${zone.name} ${zone.offset}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    })
    .sort((a, b) => rank(a) - rank(b));
}
