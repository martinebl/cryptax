import { describe, it, expect } from 'vitest';
import BigNumber from 'bignumber.js';
import { EUROPEAN_CSV, FILLED_LIST_CSV, YAHOO_CSV } from '$lib/prices/fixtures';
import { applyPriceSuggestions, decimalDetection, openPriceFile, priceBatches, priceSuggestions, readPriceRows, setPriceRole } from '$lib/prices/price-file';

const bn = (n: string) => new BigNumber(n);

describe('opening a Yahoo Finance export', () => {
  const { file, draft } = openPriceFile('BTC-EUR.csv', YAHOO_CSV);

  it('sets Date and Close by name, and ignores Open, High, Low and Volume', () => {
    expect(draft.columns).toEqual({ date: 'Date', price: 'Close' });
    expect(draft.notes).toMatchObject({ Date: 'Recognised by its name', Close: 'Close is used as the day’s price', 'Adj Close': 'Same as Close here' });
  });

  it('reads the asset and currency from the file name, and picks the date format', () => {
    expect(draft.asset).toEqual({ mode: 'filename' });
    expect(draft.currency).toEqual({ mode: 'filename' });
    expect(file.fromName).toEqual({ asset: 'BTC', currency: 'EUR' });
    expect(draft.dateFormat).toBe('YYYY-MM-DD');
    expect(draft.decimalSeparator).toBe('.');
  });

  it('gives one batch of daily prices', () => {
    const [batch] = priceBatches(readPriceRows(draft, file), file.name);
    expect(batch.asset).toBe('BTC');
    expect(batch.currency).toBe('EUR');
    expect(batch.prices.get('2021-02-03')).toEqual(bn('30501.77'));
    expect(batch.prices.size).toBe(4);
  });
});

describe('opening a European export', () => {
  const { file, draft } = openPriceFile('kas-koers.csv', EUROPEAN_CSV);

  it('finds the date column by its values and picks the only format that reads them', () => {
    expect(draft.delimiter).toBe(';');
    expect(draft.columns.date).toBe('Datum');
    expect(draft.notes.Datum).toBe('Its values look like dates');
    expect(draft.dateFormat).toBe('DD/MM/YYYY');
    expect(draft.autoPicked).toBe('DD/MM/YYYY');
  });

  it('only suggests the price column, and detects the decimal comma', () => {
    expect(draft.columns.price).toBeUndefined();
    expect(priceSuggestions(draft, file)).toEqual(new Map([['Slot', 'price']]));
    expect(draft.decimalSeparator).toBe(',');
  });

  it('reads the asset from the file name but not the currency', () => {
    expect(file.fromName).toEqual({ asset: 'KAS', currency: undefined });
  });

  it('reads prices once the suggestion is taken and the currency typed, skipping the blank row', () => {
    const ready = { ...applyPriceSuggestions(draft, file), currency: { mode: 'fixed' as const, value: 'eur' } };
    const rows = readPriceRows(ready, file);
    expect(rows.map((r) => r.problem)).toEqual([undefined, undefined, 'no-price', undefined]);
    expect(rows[0]).toMatchObject({ line: 2, day: '2022-03-14', asset: 'KAS', currency: 'EUR', price: bn('0.0871') });
  });
});

describe('opening the filled-in missing list', () => {
  const { file, draft } = openPriceFile('kryptally-missing-prices.csv', FILLED_LIST_CSV);

  it('takes the asset and currency from their columns', () => {
    expect(draft.columns).toEqual({ date: 'date', price: 'price', asset: 'ticker', currency: 'currency' });
    expect(draft.asset).toEqual({ mode: 'column', column: 'ticker' });
    expect(draft.currency).toEqual({ mode: 'column', column: 'currency' });
  });

  it('gives a batch per asset, skipping the row without a price', () => {
    const batches = priceBatches(readPriceRows(draft, file), file.name);
    expect(batches.map((b) => [b.asset, b.currency, [...b.prices.keys()]])).toEqual([
      ['BTC', 'EUR', ['2020-06-11']],
      ['KAS', 'EUR', ['2020-06-11']],
    ]);
  });
});

describe('setPriceRole', () => {
  const { file, draft } = openPriceFile('kas-koers.csv', EUROPEAN_CSV);

  it('picks the date format again when a column gets the Date role', () => {
    const cleared = setPriceRole(draft, file, 'Datum', null, 'date');
    expect(cleared.columns.date).toBeUndefined();
    expect(cleared.notes.Datum).toBeUndefined();
    const again = setPriceRole({ ...cleared, dateFormat: undefined }, file, 'Datum', 'date', undefined);
    expect(again.dateFormat).toBe('DD/MM/YYYY');
  });

  it('switches the asset or currency to its column when a column gets that role', () => {
    const next = setPriceRole(draft, file, 'Volume', 'currency', undefined);
    expect(next.currency).toEqual({ mode: 'column', column: 'Volume' });
  });

  it('keeps each role on one column', () => {
    const next = setPriceRole(draft, file, 'Volume', 'date', undefined);
    expect(next.columns.date).toBe('Volume');
    expect(Object.values(next.columns).filter((c) => c === 'Datum')).toEqual([]);
  });
});

describe('decimalDetection', () => {
  it('shows a value written with the detected separator, before the price column is chosen', () => {
    const { file, draft } = openPriceFile('kas-koers.csv', EUROPEAN_CSV);
    expect(decimalDetection(draft, file)).toEqual({ separator: ',', example: '0,0871' });
  });

  it('gives no example when no value shows the separator', () => {
    const { file, draft } = openPriceFile('BTC-EUR.csv', 'Date,Close\n2021-02-03,30501\n');
    expect(decimalDetection(draft, file)).toEqual({ separator: '.', example: undefined });
  });
});
