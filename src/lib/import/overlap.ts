export interface TimeSpan {
  start: number;
  end: number;
}

/**
 * Whether two spans share at least half of the shorter one. A watch, a phone, and an
 * entry typed by hand rarely agree on exact times for the same workout or night.
 */
export function overlapsMost(a: TimeSpan, b: TimeSpan): boolean {
  const shared = Math.min(a.end, b.end) - Math.max(a.start, b.start);
  const shorter = Math.min(a.end - a.start, b.end - b.start);
  return shared > 0 && shared * 2 >= shorter;
}
