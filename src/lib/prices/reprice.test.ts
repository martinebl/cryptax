import { describe, it, expect } from 'vitest';
import BigNumber from 'bignumber.js';
import type { ICryptoToFiatConverter, PriceBatch, Transaction } from '$lib/types';
import { repriceTransactions, repriceableCount } from '$lib/prices/reprice';

const bn = (n: string) => new BigNumber(n);
const staking = (id: string, iso: string, asset: string, value?: string): Transaction => ({
  id, date: new Date(iso), type: 'staking', toAsset: asset, toAmount: bn('2'),
  ...(value ? { fiatValue: bn(value), fiatCurrency: 'EUR' } : {}),
});

const batch: PriceBatch = { asset: 'KAS', currency: 'EUR', prices: new Map([['2023-05-04', bn('0.05')]]), file: 'k.csv' };
const converter: ICryptoToFiatConverter = { getRate: async () => bn('0.05') };

describe('repricing imported transactions', () => {
  const txs = [
    staking('a', '2023-05-04T10:00:00Z', 'KAS'),
    staking('b', '2023-05-04T11:00:00Z', 'KAS', '99'), // already has a value
    staking('c', '2023-05-05T10:00:00Z', 'KAS'), // no price that day
  ];

  it('counts only transactions without a value whose day the new prices cover', () => {
    expect(repriceableCount(txs, [batch])).toBe(1);
  });

  it('prices those and returns every other transaction as it was, in order', async () => {
    const result = await repriceTransactions(txs, [batch], converter, 'EUR');
    expect(result.priced).toBe(1);
    expect(result.transactions.map((t) => t.id)).toEqual(['a', 'b', 'c']);
    expect(result.transactions[0].fiatValue).toEqual(bn('0.1'));
    expect(result.transactions[1]).toBe(txs[1]);
    expect(result.transactions[2]).toBe(txs[2]);
  });
});
