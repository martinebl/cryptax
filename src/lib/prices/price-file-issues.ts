import type { DateFormatId } from '$lib/types';
import { DATE_FORMAT_LABELS, DAY_DATE_FORMATS, columnValues, fitDateFormat, readDay } from '$lib/csv';
import type { ChecklistItem, EditorIssue } from '$lib/csv-editor';
import { DAY_MONTH_WARNING, checkDecimalSeparator, invalidIssue, isMissing, missingIssue, warning } from '$lib/csv-editor';
import type { PriceFile, PriceFileDraft, PriceRow } from '$lib/prices/price-file';
import { isConvertible, priceSuggestions } from '$lib/prices/price-file';
import { plural } from '$lib/text';

/** The editor's sections, in page order: what the prices are for, the columns, then dates and numbers. */
export type PriceSection = 'what' | 'columns' | 'format';

export type PriceIssue = EditorIssue<PriceSection, PriceFileDraft>;

const withField = (issue: PriceIssue, field: string): PriceIssue => ({ ...issue, field });


const dateValues = (draft: PriceFileDraft, file: PriceFile): string[] =>
  draft.columns.date ? columnValues(file.table, draft.columns.date).filter((v) => v !== '') : [];

/** Which formats read every date in the date column, and the one picked when only one does. */
export const priceDateFit = (draft: PriceFileDraft, file: PriceFile) =>
  fitDateFormat(dateValues(draft, file), DAY_DATE_FORMATS, 'utc', 'single');

const sourceIssues = (draft: PriceFileDraft, file: PriceFile, rows: readonly PriceRow[]): PriceIssue[] => {
  const asset = (): PriceIssue | undefined => {
    const s = draft.asset;
    if (s.mode === 'column' && !draft.columns.asset) return missingIssue('what', 'Give one column the role “Asset”, or choose another source.');
    if (s.mode === 'fixed' && s.value.trim() === '') return missingIssue('what', 'Type the asset, for example BTC.');
    if (s.mode === 'filename' && !file.fromName.asset) return missingIssue('what', 'The file name doesn’t say which asset this is. Type it instead.');
    return undefined;
  };
  const currency = (): PriceIssue | undefined => {
    const s = draft.currency;
    if (s.mode === 'column' && !draft.columns.currency) return missingIssue('what', 'Give one column the role “Currency”, or choose another source.');
    if (s.mode === 'fixed' && s.value.trim() === '') return missingIssue('what', 'Type the currency the prices are in, for example EUR.');
    if (s.mode === 'filename' && !file.fromName.currency) {
      return missingIssue('what', 'The file name doesn’t say which currency the prices are in. Choose “Same for every row” and type it, for example EUR.');
    }
    const unknown = rows.find((r) => r.currency !== undefined && !isConvertible(r.currency))?.currency;
    return unknown
      ? invalidIssue('what', `Kryptally can’t convert prices in ${unknown}. Use a currency the ECB publishes, such as EUR or USD, or a stablecoin such as USDT.`)
      : undefined;
  };
  const blankAsset = draft.asset.mode === 'column' && draft.columns.asset ? rows.filter((r) => r.asset === undefined).length : 0;
  return [
    ...[asset()].filter((i) => i !== undefined).map((i) => withField(i, 'asset')),
    ...[currency()].filter((i) => i !== undefined).map((i) => withField(i, 'currency')),
    ...(blankAsset > 0 ? [warning<PriceSection, PriceFileDraft>('what', `${plural(blankAsset, 'row has', 'rows have')} no asset and will be skipped.`)] : []),
  ];
};

const columnIssues = (draft: PriceFileDraft, file: PriceFile, rows: readonly PriceRow[]): PriceIssue[] => {
  const suggested = [...priceSuggestions(draft, file)].find(([, role]) => role === 'price')?.[0];
  const blank = rows.filter((r) => r.problem === 'no-price').length;
  return [
    ...(draft.columns.date ? [] : [withField(missingIssue('columns', 'Choose the column with the date.'), 'date')]),
    ...(draft.columns.price
      ? []
      : [withField(missingIssue('columns', suggested ? `Choose the column with the price. “${suggested}” looks like it: use the suggestion in its row.` : 'Choose the column with the price.'), 'price')]),
    ...(blank > 0 ? [warning<PriceSection, PriceFileDraft>('columns', `${plural(blank, 'row has', 'rows have')} no price and will be skipped. You can add ${blank === 1 ? 'it' : 'them'} later.`)] : []),
  ];
};

const useFormat = (format: DateFormatId) => ({
  label: `Use ${DATE_FORMAT_LABELS[format]}`,
  apply: (d: PriceFileDraft): PriceFileDraft => ({ ...d, dateFormat: format, autoPicked: undefined }),
});

const dateIssues = (draft: PriceFileDraft, file: PriceFile): PriceIssue[] => {
  const values = dateValues(draft, file);
  if (values.length === 0) return [];
  const fit = priceDateFit(draft, file);
  const format = draft.dateFormat;
  if (format === undefined) {
    return [fit.fitting.length > 0
      ? withField(missingIssue('format', 'Choose the date format the file uses.'), 'date')
      : invalidIssue('format', `None of the formats reads the dates in “${draft.columns.date}”, such as ${values[0]}.`)];
  }
  // Every value counts: a date no format reads must not slip through as a skipped row.
  const unread = values.find((v) => readDay(v, format) === undefined);
  if (unread !== undefined) {
    const other = DAY_DATE_FORMATS.find((f) => values.every((v) => readDay(v, f) !== undefined));
    return [invalidIssue('format', `The ${DATE_FORMAT_LABELS[format]} format can’t read the dates in this file, such as ${unread}.`, other && useFormat(other))];
  }
  const dayMonth = fit.dayMonthAmbiguous && (format === 'DD/MM/YYYY' || format === 'MM/DD/YYYY');
  return dayMonth ? [warning('format', DAY_MONTH_WARNING)] : [];
};

const numberIssues = (draft: PriceFileDraft, file: PriceFile, rows: readonly PriceRow[]): PriceIssue[] => {
  if (!draft.columns.price) return [];
  const values = columnValues(file.table, draft.columns.price).filter((v) => v !== '');
  const misread = checkDecimalSeparator<PriceFileDraft>(values, draft.decimalSeparator, 'Prices', (d, decimalSeparator) => ({ ...d, decimalSeparator }));
  if (misread) return [invalidIssue('format', misread.message, misread.fix)];
  const unreadable = rows.filter((r) => r.problem === 'price');
  return unreadable.length > 0
    ? [invalidIssue('format', `${plural(unreadable.length, 'price', 'prices')} can’t be read as a number above 0, such as “${unreadable[0].priceRaw}”.`)]
    : [];
};

/** Every problem with the draft, in page order. Missing ones stay a to-do until adding is tried. */
export const priceFileIssues = (draft: PriceFileDraft, file: PriceFile, rows: readonly PriceRow[]): PriceIssue[] => [
  ...sourceIssues(draft, file, rows),
  ...columnIssues(draft, file, rows),
  ...dateIssues(draft, file),
  ...numberIssues(draft, file, rows),
];

/** The gentle to-do list: the four things a price file needs. */
export const priceChecklist = (issues: readonly PriceIssue[]): ChecklistItem<PriceSection>[] => {
  const open = (field: string) => issues.some((i) => isMissing(i) && i.field === field);
  return [
    { label: 'The asset', done: !open('asset'), section: 'what' },
    { label: 'The currency', done: !open('currency'), section: 'what' },
    { label: 'The date column', done: !open('date'), section: 'columns' },
    { label: 'The price column', done: !open('price'), section: 'columns' },
  ];
};

/** Whether the rows can be read: nothing is wrong beyond a missing asset or currency. */
export const rowsReadable = (issues: readonly PriceIssue[]): boolean =>
  !issues.some((i) => i.sev === 'error' && !(i.section === 'what' && i.kind === 'missing'));
