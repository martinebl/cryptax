import { describe, it, expect } from 'vitest';
import { readFileName, resolveSource, sourceForMode } from '$lib/csv-editor/value-source';

describe('readFileName', () => {
  it('reads the asset and currency from names like BTC-EUR.csv', () => {
    expect(readFileName('BTC-EUR.csv')).toEqual({ asset: 'BTC', currency: 'EUR' });
    expect(readFileName('btc-eur-2023.csv')).toEqual({ asset: 'BTC', currency: 'EUR' });
    expect(readFileName('ETH_USD.csv')).toEqual({ asset: 'ETH', currency: 'USD' });
  });

  it('gives only what it can read', () => {
    expect(readFileName('kas-koers.csv')).toEqual({ asset: 'KAS', currency: undefined });
    expect(readFileName('kryptally-missing-prices.csv')).toEqual({ asset: undefined, currency: undefined });
    expect(readFileName('EUR-prices.csv')).toEqual({ asset: undefined, currency: undefined });
  });
});

describe('resolveSource', () => {
  const row = { Ticker: ' KAS ', Price: '0.1' };

  it('reads each mode', () => {
    expect(resolveSource({ mode: 'fixed', value: ' btc ' }, { row })).toBe('btc');
    expect(resolveSource({ mode: 'column', column: 'Ticker' }, { row })).toBe('KAS');
    expect(resolveSource({ mode: 'filename' }, { row, fromFileName: 'BTC' })).toBe('BTC');
    expect(resolveSource({ mode: 'embedded' }, { row, embedded: 'EUR' })).toBe('EUR');
    expect(resolveSource({ mode: 'none' }, { row })).toBeUndefined();
    expect(resolveSource(undefined, { row })).toBeUndefined();
  });

  it('is undefined for a blank value or a missing column', () => {
    expect(resolveSource({ mode: 'fixed', value: '  ' }, { row })).toBeUndefined();
    expect(resolveSource({ mode: 'column', column: 'Nope' }, { row })).toBeUndefined();
  });
});

describe('sourceForMode', () => {
  it('keeps what the user entered when switching back to a mode', () => {
    expect(sourceForMode('fixed', { mode: 'fixed', value: 'EUR' })).toEqual({ mode: 'fixed', value: 'EUR' });
    expect(sourceForMode('fixed', { mode: 'filename' })).toEqual({ mode: 'fixed', value: '' });
    expect(sourceForMode('column', undefined)).toEqual({ mode: 'column', column: '' });
    expect(sourceForMode('filename', { mode: 'fixed', value: 'EUR' })).toEqual({ mode: 'filename' });
  });
});
