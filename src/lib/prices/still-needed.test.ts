import { describe, it, expect } from 'vitest';
import BigNumber from 'bignumber.js';
import type { PriceBatch, Transaction } from '$lib/types';
import { filledBy, groupNeeded, missingListCsv, neededDays } from '$lib/prices/still-needed';

const bn = (n: string) => new BigNumber(n);
const buy = (id: string, iso: string, asset: string, fiatValue?: string): Transaction => ({
  id, date: new Date(iso), type: 'buy', fromAsset: 'EUR', fromAmount: bn('10'), toAsset: asset, toAmount: bn('1'),
  ...(fiatValue ? { fiatValue: bn(fiatValue), fiatCurrency: 'EUR' } : {}),
});
const staking = (id: string, iso: string, asset: string): Transaction => ({ id, date: new Date(iso), type: 'staking', toAsset: asset, toAmount: bn('2') });

describe('neededDays', () => {
  it('counts each asset and UTC day without a price once, with its transactions', () => {
    const txs = [
      staking('a', '2023-05-04T23:30:00Z', 'kas'),
      staking('b', '2023-05-04T01:00:00Z', 'KAS'),
      staking('c', '2023-05-05T00:10:00+02:00', 'KAS'), // still 4 May in UTC
      staking('d', '2023-06-01T12:00:00Z', 'ADA'),
      buy('e', '2023-06-01T12:00:00Z', 'ADA', '300'), // has a value
    ];
    expect(neededDays(txs)).toEqual([
      { asset: 'ADA', day: '2023-06-01', transactions: 1 },
      { asset: 'KAS', day: '2023-05-04', transactions: 3 },
    ]);
  });
});

describe('groupNeeded', () => {
  it('groups days per asset with the range and transaction count', () => {
    const groups = groupNeeded([
      { asset: 'KAS', day: '2023-05-04', transactions: 3 },
      { asset: 'KAS', day: '2023-07-09', transactions: 1 },
      { asset: 'ADA', day: '2023-06-01', transactions: 1 },
    ]);
    expect(groups).toEqual([
      { asset: 'KAS', from: '2023-05-04', to: '2023-07-09', days: ['2023-05-04', '2023-07-09'], transactions: 4 },
      { asset: 'ADA', from: '2023-06-01', to: '2023-06-01', days: ['2023-06-01'], transactions: 1 },
    ]);
  });
});

describe('missingListCsv', () => {
  it('writes one row per asset and day with an empty price', () => {
    expect(missingListCsv([{ asset: 'KAS', day: '2023-05-04', transactions: 3 }], 'DKK')).toBe('ticker,date,currency,price\nKAS,2023-05-04,DKK,\n');
  });
});

describe('filledBy', () => {
  it('lists the needed days a batch has a price for, in any currency', () => {
    const needed = [{ asset: 'KAS', day: '2023-05-04', transactions: 3 }, { asset: 'KAS', day: '2023-05-05', transactions: 1 }];
    const batch: PriceBatch = { asset: 'KAS', currency: 'USD', prices: new Map([['2023-05-04', bn('0.02')]]), file: 'k.csv' };
    expect(filledBy(needed, [batch])).toEqual([needed[0]]);
  });
});
