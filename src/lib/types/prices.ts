import type BigNumber from 'bignumber.js';

/** A UTC day, written YYYY-MM-DD. */
export type Day = string;

/**
 * The user's own daily prices for one asset in one currency (BTC in EUR), stored on this device
 * and used before any online lookup. Prices for the same asset in another currency are a
 * separate set.
 */
export interface PriceSet {
  /** The asset's ticker, uppercase. */
  asset: string;
  /** The currency the prices are in, uppercase. */
  currency: string;
  /** One price per day. */
  prices: Map<Day, BigNumber>;
  /** The names of the files the prices came from, oldest first. Only the names are kept, not the files. */
  files: string[];
}

/** Prices read from one file for one asset and currency, before they are merged into a set. */
export interface PriceBatch {
  asset: string;
  currency: string;
  prices: Map<Day, BigNumber>;
  file: string;
}
