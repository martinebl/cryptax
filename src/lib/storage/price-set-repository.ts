import BigNumber from 'bignumber.js';
import type { PriceSet } from '$lib/types';
import type { IStorage } from '$lib/storage/storage';
import { GECKO_COIN_IDS } from '$lib/converters/coin-ids';

const KEY = 'kryptally-price-sets';
/** Where earlier versions kept uploaded prices: one entry per CoinGecko coin id, with one currency each. */
const LEGACY_KEY = 'kryptally-price-data';

interface SerializedSet {
  asset: string;
  currency: string;
  prices: Record<string, string>;
  files: string[];
}

const serialize = (s: PriceSet): SerializedSet => ({
  asset: s.asset,
  currency: s.currency,
  prices: Object.fromEntries([...s.prices].map(([day, price]) => [day, price.toFixed()])),
  files: s.files,
});

const deserialize = (s: SerializedSet): PriceSet => ({
  asset: s.asset,
  currency: s.currency,
  prices: new Map(Object.entries(s.prices).map(([day, price]) => [day, new BigNumber(price)])),
  files: s.files ?? [],
});

const parse = <T>(raw: string | null, fallback: T, what: string): T => {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch (e) {
    console.warn(`Ignoring corrupted stored ${what}`, e);
    return fallback;
  }
};

const TICKER_BY_COIN_ID = new Map(Object.entries(GECKO_COIN_IDS).map(([ticker, id]) => [id, ticker]));

/** Turns the earlier per-coin store ({ bitcoin: { prices, currency } }) into price sets. */
export const migrateLegacyPrices = (legacy: Record<string, { prices: Record<string, string>; currency: string }>): PriceSet[] =>
  Object.entries(legacy).map(([coinId, data]) =>
    deserialize({
      asset: TICKER_BY_COIN_ID.get(coinId) ?? coinId.toUpperCase(),
      currency: data.currency.toUpperCase(),
      prices: data.prices,
      files: [],
    }),
  );

export interface IPriceSetRepository {
  /** The stored price sets; on first use, the prices stored by earlier versions. */
  load(): Promise<PriceSet[]>;
  /** Replaces the stored sets. */
  save(sets: readonly PriceSet[]): Promise<void>;
}

export const createPriceSetRepository = (storage: IStorage): IPriceSetRepository => {
  // Writes replace one key; queue them so they land in the order they were made.
  let pendingWrite: Promise<void> = Promise.resolve();

  return {
    load: async () => {
      const raw = await storage.get(KEY);
      if (raw !== null) return parse<SerializedSet[]>(raw, [], 'price sets').map(deserialize);
      return migrateLegacyPrices(parse(await storage.get(LEGACY_KEY), {}, 'price data'));
    },

    save: (sets) => {
      const write = pendingWrite
        .catch(() => {}) // a failed earlier write must not block later ones
        .then(() => storage.set(KEY, JSON.stringify(sets.map(serialize))));
      pendingWrite = write;
      return write;
    },
  };
};
