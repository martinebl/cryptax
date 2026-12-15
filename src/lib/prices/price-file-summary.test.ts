import { describe, it, expect } from 'vitest';
import BigNumber from 'bignumber.js';
import type { PriceSet } from '$lib/types';
import { openPriceFile, priceBatches, readPriceRows } from '$lib/prices/price-file';
import { priceFileIssues } from '$lib/prices/price-file-issues';
import { addedMessage, impactLines, previewSummary } from '$lib/prices/price-file-summary';
import { FILLED_LIST_CSV, YAHOO_CSV } from '$lib/prices/fixtures';

const yahoo = () => {
  const { file, draft } = openPriceFile('BTC-EUR.csv', YAHOO_CSV);
  const rows = readPriceRows(draft, file);
  return { file, draft, rows, batches: priceBatches(rows, file.name) };
};

describe('previewSummary', () => {
  it('counts the prices and gives the range', () => {
    const { file, draft, rows } = yahoo();
    expect(previewSummary(draft, rows, priceFileIssues(draft, file, rows))).toEqual({ text: '4 prices · 3 Feb 2021 → 6 Feb 2021', tone: 'success' });
  });

  it('asks for the columns first', () => {
    const { draft, rows } = yahoo();
    expect(previewSummary({ ...draft, columns: { date: 'Date' } }, rows, []).text).toBe('Pick the date and price columns');
  });

  it('counts the assets in a list with several', () => {
    const { file, draft } = openPriceFile('kryptally-missing-prices.csv', FILLED_LIST_CSV);
    const rows = readPriceRows(draft, file);
    expect(previewSummary(draft, rows, priceFileIssues(draft, file, rows)).text).toBe('2 prices · 2 assets · 11 Jun 2020');
  });
});

describe('impactLines', () => {
  const existing: PriceSet = {
    asset: 'BTC', currency: 'EUR', prices: new Map([['2021-02-01', new BigNumber('1')], ['2021-02-02', new BigNumber('2')]]), files: ['btc-old.csv'],
  };

  it('says what is added, how it merges and which needed prices it fills', () => {
    const { batches } = yahoo();
    const needed = [{ asset: 'BTC', day: '2021-02-04', transactions: 2 }, { asset: 'BTC', day: '2021-02-05', transactions: 1 }, { asset: 'ETH', day: '2021-02-05', transactions: 1 }];
    expect(impactLines([existing], batches, needed)).toEqual([
      { tone: 'info', text: 'Adds 4 days of BTC prices in EUR.' },
      { tone: 'info', text: 'Merges with btc-old.csv. BTC in EUR will cover 1 Feb 2021 → 6 Feb 2021, with no overlap.' },
      { tone: 'ok', text: 'Fills all 2 BTC prices that are still needed.' },
    ]);
  });

  it('says how many days the file replaces', () => {
    const { batches } = yahoo();
    const overlapping = { ...existing, prices: new Map([['2021-02-03', new BigNumber('1')]]) };
    expect(impactLines([overlapping], batches, [])[1].text).toBe(
      'Merges with btc-old.csv. 1 day already there is replaced by this file. BTC in EUR will cover 3 Feb 2021 → 6 Feb 2021.',
    );
  });

  it('keeps another currency of the same asset as a separate set', () => {
    const { batches } = yahoo();
    const usd = { ...existing, currency: 'USD', files: ['btc-usd.csv'] };
    expect(impactLines([usd], batches, [])[1].text).toBe('Your BTC prices in USD, btc-usd.csv are kept. Prices in EUR are a separate set.');
  });

  it('describes a list with several assets and the needed days it leaves open', () => {
    const { file, draft } = openPriceFile('kryptally-missing-prices.csv', FILLED_LIST_CSV);
    const batches = priceBatches(readPriceRows(draft, file), file.name);
    const needed = [
      { asset: 'BTC', day: '2020-06-11', transactions: 1 },
      { asset: 'BTC', day: '2020-06-12', transactions: 1 },
      { asset: 'KAS', day: '2020-06-11', transactions: 1 },
    ];
    expect(impactLines([], batches, needed)).toEqual([
      { tone: 'info', text: 'Adds 2 prices for 2 assets: BTC (1 day) and KAS (1 day), in EUR.' },
      { tone: 'ok', text: 'Fills 2 of the 3 prices still needed. 1 BTC day stays open (12 Jun 2020, no price in the file).' },
    ]);
  });
});

describe('addedMessage', () => {
  const batch = (asset: string, days: number) => ({
    asset, currency: 'EUR', file: 'f.csv',
    prices: new Map(Array.from({ length: days }, (_, i) => [`2021-01-${String(i + 1).padStart(2, '0')}`, new BigNumber('1')])),
  });

  it('names the asset and currency, and the transactions priced', () => {
    expect(addedMessage([batch('BTC', 3)], 2)).toBe('Added 3 BTC prices in EUR and priced 2 transactions that had no value.');
    expect(addedMessage([batch('BTC', 1)], 0)).toBe('Added 1 BTC price in EUR.');
  });

  it('lists the assets of a file with several', () => {
    expect(addedMessage([batch('BTC', 2), batch('KAS', 1)], 1)).toBe('Added 3 prices for BTC and KAS and priced 1 transaction that had no value.');
  });
});
