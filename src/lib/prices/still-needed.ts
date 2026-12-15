import type { Day, PriceBatch, Transaction } from '$lib/types';
import { pricingLeg } from '$lib/engine/enrich-fiat-values';
import { dayOf, dayRange } from '$lib/prices/days';

/** An asset and day no price was found for, and how many imported transactions it leaves without a value. */
export interface NeededDay {
  asset: string;
  day: Day;
  transactions: number;
}

/** The asset and day a transaction needs a price for, when it has no value yet. */
export const neededFor = (tx: Transaction): { asset: string; day: Day } | undefined => {
  if (tx.fiatValue !== undefined) return undefined;
  const leg = pricingLeg(tx);
  return leg && { asset: leg.asset.toUpperCase(), day: dayOf(tx.date) };
};

const key = (asset: string, day: Day) => `${asset}|${day}`;

/**
 * Every asset and day (UTC) that imported transactions still need a price for, counted
 * once per asset and day, in asset then day order.
 */
export const neededDays = (transactions: readonly Transaction[]): NeededDay[] => {
  const counts = transactions.reduce((acc, tx) => {
    const need = neededFor(tx);
    if (!need) return acc;
    const k = key(need.asset, need.day);
    const found = acc.get(k);
    return acc.set(k, { ...need, transactions: (found?.transactions ?? 0) + 1 });
  }, new Map<string, NeededDay>());
  return [...counts.values()].sort((a, b) => a.asset.localeCompare(b.asset) || a.day.localeCompare(b.day));
};

export interface NeededAsset {
  asset: string;
  from: Day;
  to: Day;
  days: Day[];
  transactions: number;
}

/** The needed days per asset, for the "Still needed" list. */
export const groupNeeded = (days: readonly NeededDay[]): NeededAsset[] => {
  const byAsset = days.reduce((acc, d) => acc.set(d.asset, [...(acc.get(d.asset) ?? []), d]), new Map<string, NeededDay[]>());
  return [...byAsset.entries()].map(([asset, list]) => {
    const range = dayRange(list.map((d) => d.day))!;
    return { asset, ...range, days: list.map((d) => d.day), transactions: list.reduce((n, d) => n + d.transactions, 0) };
  });
};

export const MISSING_LIST_HEADER = 'ticker,date,currency,price';

/** A file to fill in: one row per missing asset and day, with an empty price column. It reads back with no setup. */
export const missingListCsv = (days: readonly NeededDay[], currency: string): string =>
  [MISSING_LIST_HEADER, ...days.map((d) => `${d.asset},${d.day},${currency},`)].join('\n') + '\n';

/** The needed days that some batch has a price for. */
export const filledBy = (days: readonly NeededDay[], batches: readonly PriceBatch[]): NeededDay[] =>
  days.filter((d) => batches.some((b) => b.asset === d.asset && b.prices.has(d.day)));
