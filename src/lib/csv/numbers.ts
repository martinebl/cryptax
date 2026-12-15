import BigNumber from 'bignumber.js';
import { toNumeric } from '$lib/importers/csv-util';

export type DecimalSeparator = '.' | ',';

const NUMERIC = /^-?(\d+\.?\d*|\.\d+)$/;
const EXPONENT = /^-?(\d+\.?\d*|\.\d+)e[-+]?\d+$/i;

/** Normalizes thousands/decimal separators to a plain dot-decimal string. */
const normalizeSeparators = (raw: string, decimalSeparator: DecimalSeparator): string =>
  decimalSeparator === ','
    ? raw.replace(/[.\s]/g, '').replace(',', '.')
    : raw.replace(/[,\s]/g, '');

/**
 * Parses a numeric cell into a BigNumber. Blank means zero; currency symbols
 * and codes are stripped. Throws on anything that isn't a number.
 */
export function parseDecimal(raw: string | undefined, decimalSeparator: DecimalSeparator): BigNumber {
  const trimmed = (raw ?? '').trim();
  if (trimmed === '') return new BigNumber(0);
  // Checked before symbol stripping, which would eat the "e".
  if (EXPONENT.test(trimmed)) return new BigNumber(trimmed);
  const numeric = toNumeric(normalizeSeparators(trimmed, decimalSeparator));
  if (!NUMERIC.test(numeric)) throw new Error(`Invalid number "${raw}"`);
  return new BigNumber(numeric);
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  $: 'USD',
  '€': 'EUR',
  '£': 'GBP',
};

const CODE_SUFFIX = /\s([A-Za-z]{2,10})$/;
const CODE_PREFIX = /^([A-Za-z]{2,10})\s/;

const embeddedCurrency = (trimmed: string): string | undefined => {
  const symbol = CURRENCY_SYMBOLS[trimmed[0]];
  if (symbol) return symbol;
  const code = CODE_SUFFIX.exec(trimmed)?.[1] ?? CODE_PREFIX.exec(trimmed)?.[1];
  return code?.toUpperCase();
};

/**
 * Parses a money cell that may carry its own currency ("$1,280.00", "€5",
 * "500.00 DKK", "SEK 18,5"). Returns undefined for a blank cell.
 */
export function parseMoneyCell(
  raw: string | undefined,
  decimalSeparator: DecimalSeparator,
): { amount: BigNumber; currency: string | undefined } | undefined {
  const trimmed = (raw ?? '').trim();
  if (trimmed === '') return undefined;
  return { amount: parseDecimal(trimmed, decimalSeparator), currency: embeddedCurrency(trimmed) };
}

/** The other way of writing decimals. */
export const otherSeparator = (s: DecimalSeparator): DecimalSeparator => (s === '.' ? ',' : '.');

/** Digits grouped in threes by a mark, as in 1,234,567: there the mark can't be a decimal separator. A group never starts with 0. */
const GROUPED: Record<DecimalSeparator, RegExp> = { '.': /^[1-9]\d{0,2}(\.\d{3})+$/, ',': /^[1-9]\d{0,2}(,\d{3})+$/ };

/**
 * Whether `raw` can only have been written with `actual` as its decimal separator. With both marks,
 * the last one is the decimal separator ("39.890,55"). With one, it is unless the value is a
 * thousands grouping ("0,1032" is, "1,234" may not be).
 */
const writtenWith = (raw: string, actual: DecimalSeparator): boolean => {
  const body = raw.trim().replace(/^-/, '');
  if (!/^[\d.,]+$/.test(body)) return false;
  const hasDot = body.includes('.');
  const hasComma = body.includes(',');
  if (hasDot && hasComma) return body.lastIndexOf(actual) > body.lastIndexOf(otherSeparator(actual));
  return body.includes(actual) && !GROUPED[actual].test(body);
};

export interface DecimalMisread {
  /** A value from the file that the chosen separator reads wrongly. */
  value: string;
  /** What it would wrongly become, or undefined if it can't be read at all. */
  misreadAs: BigNumber | undefined;
  /** The separator the values are written with. */
  suggested: DecimalSeparator;
}

const tryDecimal = (raw: string, s: DecimalSeparator): BigNumber | undefined => {
  try {
    return parseDecimal(raw, s);
  } catch {
    return undefined;
  }
};

/**
 * Checks a column's values against the chosen decimal separator: with a decimal point, "0,1032"
 * would read as 1032. Returns the first such value and what it would become.
 */
export const decimalMisread = (values: readonly string[], chosen: DecimalSeparator): DecimalMisread | undefined => {
  const suggested = otherSeparator(chosen);
  const value = values.find((v) => writtenWith(v, suggested));
  return value === undefined ? undefined : { value, misreadAs: tryDecimal(value, chosen), suggested };
};

/** The decimal separator a column's numbers are written with: a decimal comma only when some value needs it. */
export const detectDecimalSeparator = (values: readonly string[]): DecimalSeparator =>
  decimalMisread(values, '.') ? ',' : '.';

/** Whether a cell is a plain number in either notation (no letters, symbols or dates). */
export const looksNumeric = (raw: string): boolean => /^-?[\d.,\s]*\d[\d.,\s]*$/.test(raw.trim()) && !/[.,]{2}/.test(raw);
