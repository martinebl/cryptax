import type { Day } from '$lib/types';

const DAY_MS = 86_400_000;

const toTime = (day: Day): number => Date.parse(`${day}T00:00:00Z`);

/** The UTC day of an instant. */
export const dayOf = (date: Date): Day => date.toISOString().slice(0, 10);

/** How many days from `from` to `to`, both included. */
export const daysInRange = (from: Day, to: Day): number => Math.round((toTime(to) - toTime(from)) / DAY_MS) + 1;

/** The earliest and latest of some days; undefined for none. */
export const dayRange = (days: Iterable<Day>): { from: Day; to: Day } | undefined => {
  const sorted = [...days].sort();
  return sorted.length === 0 ? undefined : { from: sorted[0], to: sorted[sorted.length - 1] };
};
