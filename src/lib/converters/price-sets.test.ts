import { describe, it, expect } from 'vitest';
import BigNumber from 'bignumber.js';
import type { IFiatConverter, PriceSet } from '$lib/types';
import { createFiatAndStablecoinConverter, createPriceSetConverter } from '$lib/converters/price-sets';

const bn = (n: string) => new BigNumber(n);
const fiat: IFiatConverter = {
  getRate: async (from, to) => {
    if (from === to) return bn('1');
    if (from === 'USD' && to === 'EUR') return bn('0.9');
    if (from === 'EUR' && to === 'DKK') return bn('7.45');
    throw new Error(`no rate ${from}/${to}`);
  },
};
const day = new Date('2023-03-01T15:00:00Z');

describe('createFiatAndStablecoinConverter', () => {
  const converter = createFiatAndStablecoinConverter(fiat);

  it('converts fiat at ECB rates', async () => {
    expect(await converter.getRate('EUR', 'DKK', day)).toEqual(bn('7.45'));
  });

  it('counts a stablecoin as 1 of the currency it tracks', async () => {
    expect(await converter.getRate('USDT', 'USD', day)).toEqual(bn('1'));
    expect(await converter.getRate('USDC', 'EUR', day)).toEqual(bn('0.9'));
    expect(await converter.getRate('EURC', 'EUR', day)).toEqual(bn('1'));
  });

  it('leaves crypto to the next step', async () => {
    await expect(converter.getRate('BTC', 'EUR', day)).rejects.toThrow();
  });
});

describe('createPriceSetConverter', () => {
  const sets: PriceSet[] = [
    { asset: 'BTC', currency: 'USD', prices: new Map([['2023-03-01', bn('22000')]]), files: [] },
    { asset: 'KAS', currency: 'USDT', prices: new Map([['2023-03-01', bn('0.02')]]), files: [] },
  ];
  const converter = createPriceSetConverter(() => sets, fiat);

  it('uses the price for the exact UTC day, converted to the wanted currency', async () => {
    expect(await converter.getRate('btc', 'EUR', day)).toEqual(bn('19800'));
  });

  it('converts a price set in a stablecoin through the currency it tracks', async () => {
    expect(await converter.getRate('KAS', 'USD', day)).toEqual(bn('0.02'));
  });

  it('has no price for another day or an unknown asset', async () => {
    await expect(converter.getRate('BTC', 'EUR', new Date('2023-03-02T00:00:00Z'))).rejects.toThrow();
    await expect(converter.getRate('ETH', 'EUR', day)).rejects.toThrow();
  });

  it('reads sets added after it was created', async () => {
    const live: PriceSet[] = [];
    const c = createPriceSetConverter(() => live, fiat);
    live.push({ asset: 'ETH', currency: 'EUR', prices: new Map([['2023-03-01', bn('1500')]]), files: [] });
    expect(await c.getRate('ETH', 'EUR', day)).toEqual(bn('1500'));
  });
});
