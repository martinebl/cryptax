import type { ValueSource, ValueSourceMode } from '$lib/types';
import { isIsoFiat } from '$lib/converters/fiat-currencies';

export interface FileNameValues {
  asset: string | undefined;
  currency: string | undefined;
}

/** Tickers are short; a longer first word ("kryptally-missing-prices") names something else. */
const TICKER = /^[A-Z0-9]{2,6}$/;

/**
 * The asset and currency a file's name gives, as in BTC-EUR.csv, ETH_USD.csv or btc-eur-2023.csv:
 * the first word if it looks like a ticker, and the first later word that is a currency code.
 */
export const readFileName = (name: string): FileNameValues => {
  const words = name.replace(/\.[^.]+$/, '').toUpperCase().split(/[^A-Z0-9]+/).filter((w) => w !== '');
  const [first, ...rest] = words;
  const asset = first !== undefined && TICKER.test(first) && !/^\d+$/.test(first) && !isIsoFiat(first) ? first : undefined;
  return { asset, currency: rest.find((w) => w.length === 3 && isIsoFiat(w)) };
};

export interface SourceInput {
  row: Record<string, string>;
  /** What the file name gives for this value. */
  fromFileName?: string;
  /** A currency written in the value's own cell. */
  embedded?: string;
}

/** A row's value from its source, trimmed; undefined when there is none. */
export const resolveSource = (source: ValueSource | undefined, input: SourceInput): string | undefined => {
  const value =
    source?.mode === 'fixed' ? source.value
    : source?.mode === 'column' ? input.row[source.column]
    : source?.mode === 'embedded' ? input.embedded
    : source?.mode === 'filename' ? input.fromFileName
    : undefined;
  return value?.trim() || undefined;
};

/** A source for a newly chosen mode, keeping a code or column the user already entered. */
export const sourceForMode = (mode: ValueSourceMode, current: ValueSource | undefined): ValueSource => {
  if (mode === 'fixed') return { mode, value: current?.mode === 'fixed' ? current.value : '' };
  if (mode === 'column') return { mode, column: current?.mode === 'column' ? current.column : '' };
  return { mode };
};
