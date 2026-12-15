import type BigNumber from 'bignumber.js';
import type { DateFormatId, Day, PriceBatch, ValueSource } from '$lib/types';
import type { Delimiter, DecimalSeparator, Table } from '$lib/csv';
import {
  DAY_DATE_FORMATS,
  columnValues,
  decimalMisread,
  detectDecimalSeparator,
  fitDateFormat,
  guessDelimiter,
  otherSeparator,
  parseDecimal,
  readDay,
  readTable,
} from '$lib/csv';
import type { DetectedRole, FileNameValues, NameHint, RoleAccess, RoleMap, ShapeHint } from '$lib/csv-editor';
import {
  MATCH,
  detectRoles,
  looksLikeCurrencyCodes,
  looksLikeNumbers,
  looksLikeTickers,
  normalizeHeader,
  readFileName,
  resolveSource,
  setColumnRole,
} from '$lib/csv-editor';
import { isFiat, stablecoinPeg } from '$lib/converters/fiat-currencies';

/**
 * A price file in the Prices editor: daily prices from a CSV, read with the shared CSV editor
 * machinery. Only the prices it yields are stored, never the file or these settings.
 */

export type PriceRole = 'date' | 'price' | 'asset' | 'currency';

export const PRICE_ROLES: readonly PriceRole[] = ['date', 'price', 'asset', 'currency'];

export const PRICE_ROLE_LABELS: Record<PriceRole, string> = { date: 'Date', price: 'Price', asset: 'Asset', currency: 'Currency' };

/** Where the asset or the currency comes from. */
export type PriceSource = Extract<ValueSource, { mode: 'filename' | 'column' | 'fixed' }>;

export interface PriceFileDraft {
  delimiter: Delimiter;
  decimalSeparator: DecimalSeparator;
  columns: RoleMap<PriceRole>;
  /** One date format per file; none until detected or chosen. */
  dateFormat: DateFormatId | undefined;
  /** The format the editor picked for the user, noted until they choose one themselves. */
  autoPicked: DateFormatId | undefined;
  asset: PriceSource;
  currency: PriceSource;
  /** Why a column got its role, or what else to say about it, shown under its name. */
  notes: Record<string, string>;
}

/** The file as read. Only held in memory. */
export interface PriceFile {
  name: string;
  table: Table;
  fromName: FileNameValues;
}

// ── Detection ──────────────────────────────────────────────────────────────

const BY_NAME = 'Recognised by its name';

const NAME_HINTS: readonly NameHint<PriceRole>[] = [
  { role: 'date', pattern: /^(date|day|time|timestamp|datetime|date time)$/, strength: MATCH.exact, certain: true, reason: BY_NAME },
  { role: 'price', pattern: /^close$/, strength: MATCH.exact, certain: true, reason: 'Close is used as the day’s price' },
  { role: 'price', pattern: /^(price|close price|closing price|rate|last|value)$/, strength: MATCH.exact, certain: true, reason: BY_NAME },
  { role: 'asset', pattern: /^(ticker|asset|symbol|coin|token)$/, strength: MATCH.exact, certain: true, reason: BY_NAME },
  { role: 'currency', pattern: /^(currency|quote currency|fiat|price currency)$/, strength: MATCH.exact, certain: true, reason: BY_NAME },
];

/** Columns an export has beside the price, never the day's price itself. */
const NOT_A_PRICE = /^(open|high|low|adj close|adjusted close|volume|vol|market cap|change|change %)$|volume/;

const SHAPE_HINTS: readonly ShapeHint<PriceRole>[] = [
  {
    role: 'date',
    test: (values) => fitDateFormat(values, DAY_DATE_FORMATS, 'utc', 'single').picked !== undefined && everyValueIsADate(values),
    certain: true,
    reason: 'Its values look like dates',
  },
  { role: 'date', test: everyValueIsADate, reason: 'Its values look like dates' },
  {
    role: 'price',
    test: (values, column) => !NOT_A_PRICE.test(normalizeHeader(column)) && looksLikeNumbers(values),
    reason: 'Not recognised by name, but its values look like prices.',
  },
  { role: 'currency', test: looksLikeCurrencyCodes, reason: 'Its values look like currency codes' },
  { role: 'asset', test: looksLikeTickers, reason: 'Its values look like tickers' },
];

function everyValueIsADate(values: readonly string[]): boolean {
  const filled = values.filter((v) => v.trim() !== '');
  return filled.length > 0 && DAY_DATE_FORMATS.some((f) => filled.every((v) => readDay(v, f) !== undefined));
}

const detect = (draft: Pick<PriceFileDraft, 'columns'>, table: Table): DetectedRole<PriceRole>[] =>
  detectRoles({
    headers: table.headers,
    nameHints: NAME_HINTS,
    shapeHints: SHAPE_HINTS,
    valuesOf: (column) => columnValues(table, column),
    isOpen: (role) => draft.columns[role] === undefined,
    isTaken: (column) => PRICE_ROLES.some((r) => draft.columns[r] === column),
  });

/** Roles suggested for columns without one, by column: offered as "+ Use as Price · Suggested". */
export const priceSuggestions = (draft: PriceFileDraft, file: PriceFile): Map<string, PriceRole> =>
  new Map(detect(draft, file.table).map((d) => [d.column, d.role]));

// ── Roles ──────────────────────────────────────────────────────────────────

const valuesOf = (file: PriceFile, column: string | undefined): string[] =>
  column && file.table.headers.includes(column) ? columnValues(file.table, column) : [];

/** Picks the date format when exactly one reads every value in the date column, else leaves the choice open. */
const autoPickDate = (draft: PriceFileDraft, file: PriceFile): PriceFileDraft => {
  const { picked } = fitDateFormat(valuesOf(file, draft.columns.date), DAY_DATE_FORMATS, 'utc', 'single');
  return { ...draft, dateFormat: picked, autoPicked: picked };
};

const roleAccess = (file: PriceFile): RoleAccess<PriceFileDraft, PriceRole> => ({
  read: (d) => d.columns,
  write: (d, columns) => ({ ...d, columns }),
  after: (d, role) =>
    role === 'date' ? autoPickDate(d, file)
    : role === 'asset' ? { ...d, asset: { mode: 'column', column: d.columns.asset ?? '' } }
    : role === 'currency' ? { ...d, currency: { mode: 'column', column: d.columns.currency ?? '' } }
    : d,
});

/** Gives a column a role (taking it from any other column), with its side effects. The column's note goes. */
export const setPriceRole = (
  draft: PriceFileDraft,
  file: PriceFile,
  column: string,
  role: PriceRole | null,
  replacing: PriceRole | undefined,
): PriceFileDraft => {
  const { [column]: _dropped, ...notes } = draft.notes;
  return setColumnRole({ ...draft, notes }, column, role, replacing, roleAccess(file));
};

/** Gives every suggested column its role. */
export const applyPriceSuggestions = (draft: PriceFileDraft, file: PriceFile): PriceFileDraft =>
  [...priceSuggestions(draft, file)].reduce((d, [column, role]) => setPriceRole(d, file, column, role, undefined), draft);

// ── Opening a file ─────────────────────────────────────────────────────────

/** The numbers the decimal separator is detected from: the price column, or until one is chosen, the other number columns. */
const numberValues = (draft: PriceFileDraft, file: PriceFile): string[] => {
  if (draft.columns.price) return valuesOf(file, draft.columns.price).filter((v) => v !== '');
  return file.table.headers
    .filter((h) => h !== draft.columns.date)
    .map((h) => valuesOf(file, h).filter((v) => v !== ''))
    .filter((values) => looksLikeNumbers(values))
    .flat();
};

/** The decimal separator the file's numbers use, and a value that shows it ("0,1032"). Undefined without numbers. */
export const decimalDetection = (draft: PriceFileDraft, file: PriceFile): { separator: DecimalSeparator; example: string | undefined } | undefined => {
  const values = numberValues(draft, file);
  if (values.length === 0) return undefined;
  const separator = detectDecimalSeparator(values);
  return { separator, example: values.find((v) => decimalMisread([v], otherSeparator(separator)) !== undefined) };
};

/** Notes for ignored columns worth explaining: Adj Close is the same as Close in crypto exports. */
const sameAsPriceNotes = (draft: PriceFileDraft, table: Table): Record<string, string> => {
  const price = draft.columns.price;
  if (!price) return {};
  const priceValues = columnValues(table, price).join('\n');
  return Object.fromEntries(
    table.headers
      .filter((h) => h !== price && /^adj(usted)? close$/.test(normalizeHeader(h)) && columnValues(table, h).join('\n') === priceValues)
      .map((h) => [h, `Same as ${price} here`]),
  );
};

const sourceFor = (role: 'asset' | 'currency', draft: PriceFileDraft, fromName: string | undefined, hint: string | undefined): PriceSource => {
  const column = draft.columns[role];
  if (column) return { mode: 'column', column };
  if (fromName === undefined && hint) return { mode: 'fixed', value: hint };
  return { mode: 'filename' };
};

/**
 * Reads a file and works out what it holds: the separator, which column has the date and the price
 * (set when recognised, else suggested), the date format and decimal separator, and where the asset
 * and currency come from. `hint` fills in the asset and currency when the file name doesn't say.
 */
export const openPriceFile = (
  name: string,
  csv: string,
  hint?: { asset: string; currency: string },
): { file: PriceFile; draft: PriceFileDraft } => {
  const delimiter = guessDelimiter(csv);
  const table = readTable(csv, { header: { mode: 'auto' }, delimiter, requiredColumns: [] });
  const file: PriceFile = { name, table, fromName: readFileName(name) };
  const blank: PriceFileDraft = {
    delimiter,
    decimalSeparator: '.',
    columns: {},
    dateFormat: undefined,
    autoPicked: undefined,
    asset: { mode: 'filename' },
    currency: { mode: 'filename' },
    notes: {},
  };
  const certain = detect(blank, table).filter((d) => d.certain);
  const columns = Object.fromEntries(certain.map((d) => [d.role, d.column])) as RoleMap<PriceRole>;
  const roleNotes = Object.fromEntries(certain.filter((d) => d.reason).map((d) => [d.column, d.reason!]));
  const withRoles = autoPickDate({ ...blank, columns }, file);
  return {
    file,
    draft: {
      ...withRoles,
      decimalSeparator: decimalDetection(withRoles, file)?.separator ?? '.',
      asset: sourceFor('asset', withRoles, file.fromName.asset, hint?.asset),
      currency: sourceFor('currency', withRoles, file.fromName.currency, hint?.currency),
      notes: { ...roleNotes, ...sameAsPriceNotes(withRoles, table) },
    },
  };
};

// ── Reading rows ───────────────────────────────────────────────────────────

/** Whether prices in a currency can be converted: a fiat currency at ECB rates, or a stablecoin. */
export const isConvertible = (currency: string): boolean => isFiat(currency) || stablecoinPeg(currency) !== undefined;

export type RowProblem = 'date' | 'no-price' | 'price' | 'asset' | 'currency';

export interface PriceRow {
  /** 1-based line in the file. */
  line: number;
  dateRaw: string;
  priceRaw: string;
  day: Day | undefined;
  asset: string | undefined;
  currency: string | undefined;
  price: BigNumber | undefined;
  /** Why the row can't be used; a row without a price is skipped. */
  problem: RowProblem | undefined;
}

const tryPrice = (raw: string, separator: DecimalSeparator): BigNumber | undefined => {
  try {
    const n = parseDecimal(raw, separator);
    return n.isFinite() && n.gt(0) ? n : undefined;
  } catch {
    return undefined;
  }
};

const rowProblem = (r: Omit<PriceRow, 'problem' | 'line'>, draft: PriceFileDraft): RowProblem | undefined => {
  if (draft.columns.date && draft.dateFormat && r.day === undefined) return 'date';
  if (draft.columns.price && r.priceRaw === '') return 'no-price';
  if (draft.columns.price && r.price === undefined) return 'price';
  if (r.asset === undefined) return 'asset';
  if (r.currency === undefined || !isConvertible(r.currency)) return 'currency';
  return undefined;
};

/** Every row read with the current settings; a row that fails stays, with its problem. */
export const readPriceRows = (draft: PriceFileDraft, file: PriceFile): PriceRow[] =>
  file.table.rows.map((row, i) => {
    const cell = (column: string | undefined) => (column ? (row[column] ?? '').trim() : '');
    const dateRaw = cell(draft.columns.date);
    const priceRaw = cell(draft.columns.price);
    const read = {
      dateRaw,
      priceRaw,
      day: draft.dateFormat && dateRaw !== '' ? readDay(dateRaw, draft.dateFormat) : undefined,
      asset: resolveSource(draft.asset, { row, fromFileName: file.fromName.asset })?.toUpperCase(),
      currency: resolveSource(draft.currency, { row, fromFileName: file.fromName.currency })?.toUpperCase(),
      price: priceRaw === '' ? undefined : tryPrice(priceRaw, draft.decimalSeparator),
    };
    return { line: file.table.headerLine + i + 2, ...read, problem: rowProblem(read, draft) };
  });

/** The rows that give a price. */
export const pricedRows = (rows: readonly PriceRow[]): PriceRow[] =>
  rows.filter((r) => r.problem === undefined && r.day !== undefined && r.price !== undefined);

/** The prices read, one batch per asset and currency; a later row for the same day wins. */
export const priceBatches = (rows: readonly PriceRow[], fileName: string): PriceBatch[] => {
  const byKey = pricedRows(rows).reduce((acc, r) => {
    const key = `${r.asset}|${r.currency}`;
    const batch = acc.get(key) ?? { asset: r.asset!, currency: r.currency!, prices: new Map<Day, BigNumber>(), file: fileName };
    batch.prices.set(r.day!, r.price!);
    return acc.set(key, batch);
  }, new Map<string, PriceBatch>());
  return [...byKey.values()];
};
