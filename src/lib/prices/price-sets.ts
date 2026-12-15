import type BigNumber from 'bignumber.js';
import type { Day, PriceBatch, PriceSet } from '$lib/types';
import { dayRange, daysInRange } from '$lib/prices/days';

const sameSet = (a: { asset: string; currency: string }, b: { asset: string; currency: string }): boolean =>
  a.asset === b.asset && a.currency === b.currency;

export const findSet = (sets: readonly PriceSet[], asset: string, currency: string): PriceSet | undefined =>
  sets.find((s) => sameSet(s, { asset, currency }));

export interface SetSummary {
  from: Day;
  to: Day;
  /** Days with a price. */
  days: number;
  /** Days between the first and last without one. */
  gaps: number;
}

export const summarize = (prices: ReadonlyMap<Day, BigNumber>): SetSummary | undefined => {
  const range = dayRange(prices.keys());
  return range && { ...range, days: prices.size, gaps: daysInRange(range.from, range.to) - prices.size };
};

/**
 * Adds a file's prices to its set (asset + currency), or starts a new set. Where days overlap,
 * the newest file wins. Other sets, including the same asset in another currency, are kept.
 */
export const mergeBatch = (sets: readonly PriceSet[], batch: PriceBatch): PriceSet[] => {
  const existing = findSet(sets, batch.asset, batch.currency);
  if (!existing) {
    return [...sets, { asset: batch.asset, currency: batch.currency, prices: new Map(batch.prices), files: [batch.file] }];
  }
  const merged: PriceSet = {
    ...existing,
    prices: new Map([...existing.prices, ...batch.prices]),
    files: [...existing.files.filter((f) => f !== batch.file), batch.file],
  };
  return sets.map((s) => (s === existing ? merged : s));
};

export const mergeBatches = (sets: readonly PriceSet[], batches: readonly PriceBatch[]): PriceSet[] =>
  batches.reduce<PriceSet[]>((acc, b) => mergeBatch(acc, b), [...sets]);

export const removeSet = (sets: readonly PriceSet[], asset: string, currency: string): PriceSet[] =>
  sets.filter((s) => !sameSet(s, { asset, currency }));

/** How adding a batch changes the user's price data, for "What this adds". */
export interface MergePreview {
  batch: PriceBatch;
  added: SetSummary;
  /** The set it merges into, if there is one. */
  existing: PriceSet | undefined;
  /** Days already in that set that this file replaces. */
  replaced: number;
  /** What the set covers afterwards. */
  combined: SetSummary;
  /** Sets for the same asset in other currencies, which are kept side by side. */
  otherCurrencies: PriceSet[];
}

export const previewMerge = (sets: readonly PriceSet[], batch: PriceBatch): MergePreview | undefined => {
  const added = summarize(batch.prices);
  if (!added) return undefined;
  const existing = findSet(sets, batch.asset, batch.currency);
  const combinedPrices = new Map([...(existing?.prices ?? []), ...batch.prices]);
  return {
    batch,
    added,
    existing,
    replaced: existing ? [...batch.prices.keys()].filter((d) => existing.prices.has(d)).length : 0,
    combined: summarize(combinedPrices) ?? added,
    otherCurrencies: sets.filter((s) => s.asset === batch.asset && s.currency !== batch.currency),
  };
};

/**
 * The user's price for an asset on a day: from a set in `preferred` currency if one has the day,
 * else from the first set that has it.
 */
export const findPrice = (
  sets: readonly PriceSet[],
  asset: string,
  day: Day,
  preferred: string,
): { price: BigNumber; currency: string } | undefined => {
  const upper = asset.toUpperCase();
  const having = sets.filter((s) => s.asset === upper && s.prices.has(day));
  const set = having.find((s) => s.currency === preferred.toUpperCase()) ?? having[0];
  return set && { price: set.prices.get(day)!, currency: set.currency };
};
