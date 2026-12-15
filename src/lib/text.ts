import type BigNumber from 'bignumber.js';

/** "1 row", "3 rows"; `many` for irregular plurals. */
export const plural = (n: number, word: string, many = `${word}s`): string => `${n} ${n === 1 ? word : many}`;

/** True for undefined, empty, or only whitespace. */
export const isBlank = (s: string | undefined): boolean => (s ?? '').trim() === '';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A YYYY-MM-DD day spelled out, "4 Jan 2025", so a mixed-up day and month is easy to spot. */
export const formatDay = (day: string): string => {
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${MONTH_NAMES[m - 1]} ${y}`;
};

/** "4 Jan 2025" for a date's UTC day. */
export const formatUtcDay = (date: Date): string => formatDay(date.toISOString().slice(0, 10));

/** "3 Feb 2024 → 17 Feb 2025", or one day alone. */
export const formatDayRange = (from: string, to: string): string =>
  from === to ? formatDay(from) : `${formatDay(from)} → ${formatDay(to)}`;

/**
 * A price or rate for display: grouped with two decimals from 1,000, two decimals from 1,
 * and four significant digits below that ("0.09812").
 */
export const formatPrice = (n: BigNumber): string => {
  const abs = n.abs();
  if (abs.gte(1000)) return n.toFormat(2);
  if (abs.gte(1)) return n.toFixed(2);
  return n.isZero() ? '0' : n.precision(4).toFixed();
};
