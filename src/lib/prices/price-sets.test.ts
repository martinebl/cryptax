import { describe, it, expect } from 'vitest';
import BigNumber from 'bignumber.js';
import type { PriceBatch, PriceSet } from '$lib/types';
import { findPrice, mergeBatch, mergeBatches, previewMerge, removeSet, summarize } from '$lib/prices/price-sets';

const prices = (entries: Record<string, string>) => new Map(Object.entries(entries).map(([d, p]) => [d, new BigNumber(p)]));
const batch = (asset: string, currency: string, entries: Record<string, string>, file: string): PriceBatch =>
  ({ asset, currency, prices: prices(entries), file });
const set = (asset: string, currency: string, entries: Record<string, string>, files: string[]): PriceSet =>
  ({ asset, currency, prices: prices(entries), files });

describe('summarize', () => {
  it('gives the range, the days with a price and the gaps in between', () => {
    expect(summarize(prices({ '2023-03-01': '1', '2023-03-04': '2', '2023-03-02': '3' }))).toEqual({
      from: '2023-03-01', to: '2023-03-04', days: 3, gaps: 1,
    });
    expect(summarize(new Map())).toBeUndefined();
  });
});

describe('mergeBatch', () => {
  it('starts a set for a new asset and currency', () => {
    const sets = mergeBatch([], batch('BTC', 'EUR', { '2023-03-01': '20000' }, 'btc.csv'));
    expect(sets).toEqual([set('BTC', 'EUR', { '2023-03-01': '20000' }, ['btc.csv'])]);
  });

  it('merges into the same asset and currency, the newest file winning where days overlap', () => {
    const before = [set('BTC', 'EUR', { '2023-03-01': '1', '2023-03-02': '2' }, ['old.csv'])];
    const [merged] = mergeBatch(before, batch('BTC', 'EUR', { '2023-03-02': '9', '2023-03-03': '3' }, 'new.csv'));
    expect(merged.prices).toEqual(prices({ '2023-03-01': '1', '2023-03-02': '9', '2023-03-03': '3' }));
    expect(merged.files).toEqual(['old.csv', 'new.csv']);
  });

  it('keeps another currency of the same asset side by side', () => {
    const sets = mergeBatches([], [batch('BTC', 'EUR', { '2023-03-01': '1' }, 'a.csv'), batch('BTC', 'USD', { '2023-03-01': '2' }, 'b.csv')]);
    expect(sets.map((s) => `${s.asset}/${s.currency}`)).toEqual(['BTC/EUR', 'BTC/USD']);
  });

  it('removes one set', () => {
    const sets = [set('BTC', 'EUR', {}, []), set('BTC', 'USD', {}, [])];
    expect(removeSet(sets, 'BTC', 'EUR').map((s) => s.currency)).toEqual(['USD']);
  });
});

describe('previewMerge', () => {
  it('reports what the file adds, what it replaces, and the range afterwards', () => {
    const before = [set('BTC', 'EUR', { '2023-03-01': '1', '2023-03-02': '2' }, ['old.csv']), set('BTC', 'USD', { '2023-03-01': '1' }, ['usd.csv'])];
    const preview = previewMerge(before, batch('BTC', 'EUR', { '2023-03-02': '9', '2023-03-05': '3' }, 'new.csv'))!;
    expect(preview.added).toMatchObject({ from: '2023-03-02', to: '2023-03-05', days: 2 });
    expect(preview.existing?.files).toEqual(['old.csv']);
    expect(preview.replaced).toBe(1);
    expect(preview.combined).toEqual({ from: '2023-03-01', to: '2023-03-05', days: 3, gaps: 2 });
    expect(preview.otherCurrencies.map((s) => s.currency)).toEqual(['USD']);
  });
});

describe('findPrice', () => {
  const sets = [set('BTC', 'USD', { '2023-03-01': '22000' }, []), set('BTC', 'EUR', { '2023-03-01': '20000' }, [])];

  it('prefers a set in the wanted currency', () => {
    expect(findPrice(sets, 'btc', '2023-03-01', 'EUR')).toEqual({ price: new BigNumber('20000'), currency: 'EUR' });
  });

  it('falls back to any set with the day, and finds nothing for another day', () => {
    expect(findPrice(sets, 'BTC', '2023-03-01', 'DKK')?.currency).toBe('USD');
    expect(findPrice(sets, 'BTC', '2023-03-02', 'EUR')).toBeUndefined();
  });
});
