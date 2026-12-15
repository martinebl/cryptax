import BigNumber from 'bignumber.js';
import type { ICryptoToFiatConverter, IFiatConverter, PriceSet } from '$lib/types';
import { isFiat, stablecoinPeg } from '$lib/converters/fiat-currencies';
import { findPrice } from '$lib/prices/price-sets';
import { dayOf } from '$lib/prices/days';

/**
 * The rate from one currency to another on a day: ECB rates between fiat currencies, and a
 * stablecoin as exactly 1 of the currency it tracks. Throws for anything else.
 */
export const currencyRate = async (fiat: IFiatConverter, from: string, to: string, date: Date): Promise<BigNumber> => {
  const source = stablecoinPeg(from) ?? from.toUpperCase();
  const target = to.toUpperCase();
  if (source === target) return new BigNumber(1);
  if (!isFiat(source)) throw new Error(`No exchange rate for ${from}`);
  return fiat.getRate(source, target, date);
};

/** Step 1 of the price lookup: fiat currencies at ECB rates, and stablecoins at the currency they track. */
export const createFiatAndStablecoinConverter = (fiat: IFiatConverter): ICryptoToFiatConverter => ({
  getRate: async (asset, fiatCurrency, datetime) => {
    if (!isFiat(asset) && stablecoinPeg(asset) === undefined) throw new Error(`${asset} is not fiat or a stablecoin`);
    return currencyRate(fiat, asset, fiatCurrency, datetime);
  },
});

/**
 * Step 2: the user's own price data, for the transaction's exact UTC day. A price in another
 * currency is converted with that day's ECB rate. The sets are read on every lookup, so prices
 * added later are used right away.
 */
export const createPriceSetConverter = (sets: () => readonly PriceSet[], fiat: IFiatConverter): ICryptoToFiatConverter => ({
  getRate: async (asset, fiatCurrency, datetime) => {
    const day = dayOf(datetime);
    const found = findPrice(sets(), asset, day, fiatCurrency);
    if (!found) throw new Error(`No price data for ${asset} on ${day}`);
    return found.price.times(await currencyRate(fiat, found.currency, fiatCurrency, datetime));
  },
});
