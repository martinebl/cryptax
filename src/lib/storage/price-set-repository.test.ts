import { describe, it, expect } from 'vitest';
import BigNumber from 'bignumber.js';
import type { PriceSet } from '$lib/types';
import type { IStorage } from '$lib/storage/storage';
import { createPriceSetRepository } from '$lib/storage/price-set-repository';

const createInMemoryStorage = (initial: Record<string, string> = {}): IStorage => {
  const data = new Map(Object.entries(initial));
  return {
    get: async (key) => data.get(key) ?? null,
    set: async (key, value) => void data.set(key, value),
    remove: async (key) => void data.delete(key),
  };
};

const sets: PriceSet[] = [
  { asset: 'BTC', currency: 'EUR', prices: new Map([['2023-03-01', new BigNumber('20123.123456789012345')]]), files: ['btc.csv'] },
];

describe('createPriceSetRepository', () => {
  it('round-trips price sets without losing precision', async () => {
    const repo = createPriceSetRepository(createInMemoryStorage());
    await repo.save(sets);
    expect(await repo.load()).toEqual(sets);
  });

  it('starts empty', async () => {
    expect(await createPriceSetRepository(createInMemoryStorage()).load()).toEqual([]);
  });

  it('migrates prices stored by earlier versions, keyed by coin id', async () => {
    const legacy = JSON.stringify({
      bitcoin: { prices: { '2023-03-01': '20000' }, currency: 'USD' },
      kaspa: { prices: { '2023-03-02': '0.02' }, currency: 'eur' },
    });
    const loaded = await createPriceSetRepository(createInMemoryStorage({ 'kryptally-price-data': legacy })).load();
    expect(loaded.map((s) => [s.asset, s.currency, s.prices.size, s.files])).toEqual([
      ['BTC', 'USD', 1, []],
      ['KASPA', 'EUR', 1, []],
    ]);
  });

  it('ignores corrupted data', async () => {
    expect(await createPriceSetRepository(createInMemoryStorage({ 'kryptally-price-sets': '{nope' })).load()).toEqual([]);
  });
});
