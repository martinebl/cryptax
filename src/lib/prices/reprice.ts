import type { ICryptoToFiatConverter, PriceBatch, Transaction } from '$lib/types';
import { enrichFiatValues } from '$lib/engine/enrich-fiat-values';
import { neededFor } from '$lib/prices/still-needed';

/** Whether new prices cover a transaction that has no value yet. */
const coveredBy = (batches: readonly PriceBatch[]) => (tx: Transaction): boolean => {
  const need = neededFor(tx);
  return need !== undefined && batches.some((b) => b.asset === need.asset && b.prices.has(need.day));
};

/** How many imported transactions without a value the new prices can price. */
export const repriceableCount = (transactions: readonly Transaction[], batches: readonly PriceBatch[]): number =>
  transactions.filter(coveredBy(batches)).length;

/**
 * Prices the transactions without a value that the new prices cover; every other transaction,
 * including those that already have a value, is returned as it was, in the same order. Use a
 * converter that reads the user's price data (not an online one), so nothing else is looked up.
 */
export const repriceTransactions = async (
  transactions: readonly Transaction[],
  batches: readonly PriceBatch[],
  converter: ICryptoToFiatConverter,
  fiatCurrency: string,
): Promise<{ transactions: Transaction[]; priced: number }> => {
  const targets = transactions.filter(coveredBy(batches));
  // One enrichment run, which looks the prices up one at a time.
  const enriched = (await enrichFiatValues(targets, converter, fiatCurrency)).transactions;
  const replacement = new Map(targets.map((tx, i) => [tx, enriched[i]]));
  return {
    transactions: transactions.map((tx) => replacement.get(tx) ?? tx),
    priced: enriched.filter((tx) => tx.fiatValue !== undefined).length,
  };
};
