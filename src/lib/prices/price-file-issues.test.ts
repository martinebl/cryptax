import { describe, it, expect } from 'vitest';
import type { PriceFile, PriceFileDraft } from '$lib/prices/price-file';
import { applyPriceSuggestions, openPriceFile, readPriceRows } from '$lib/prices/price-file';
import { priceChecklist, priceFileIssues } from '$lib/prices/price-file-issues';
import { EUROPEAN_CSV, YAHOO_CSV } from '$lib/prices/fixtures';

const issuesOf = (draft: PriceFileDraft, file: PriceFile) => priceFileIssues(draft, file, readPriceRows(draft, file));
const messages = (draft: PriceFileDraft, file: PriceFile) => issuesOf(draft, file).map((i) => i.message);

describe('a Yahoo export', () => {
  it('has no problems', () => {
    const { file, draft } = openPriceFile('BTC-EUR.csv', YAHOO_CSV);
    expect(issuesOf(draft, file)).toEqual([]);
  });
});

describe('a European export as opened', () => {
  const { file, draft } = openPriceFile('kas-koers.csv', EUROPEAN_CSV);

  it('is missing the currency and the price column, pointing at the suggestion', () => {
    const issues = issuesOf(draft, file);
    expect(issues.filter((i) => i.kind === 'missing').map((i) => [i.section, i.field])).toEqual([['what', 'currency'], ['columns', 'price']]);
    expect(messages(draft, file)).toContain('Choose the column with the price. “Slot” looks like it: use the suggestion in its row.');
    expect(priceChecklist(issues).map((c) => c.done)).toEqual([true, false, true, false]);
  });

  it('warns about the row without a price once the price column is set', () => {
    const ready = { ...applyPriceSuggestions(draft, file), currency: { mode: 'fixed' as const, value: 'EUR' } };
    expect(issuesOf(ready, file)).toEqual([
      { sev: 'warn', section: 'columns', message: '1 row has no price and will be skipped. You can add it later.' },
    ]);
  });

  it('offers the decimal comma when read with a decimal point', () => {
    const wrong = { ...applyPriceSuggestions(draft, file), currency: { mode: 'fixed' as const, value: 'EUR' }, decimalSeparator: '.' as const };
    const issue = issuesOf(wrong, file).find((i) => i.section === 'format')!;
    expect(issue.message).toBe('Prices like 0,0871 use a decimal comma. Read with a decimal point, 0,0871 becomes 871.00.');
    expect(issue.fix?.apply(wrong).decimalSeparator).toBe(',');
  });

  it('offers the format that reads every date when the chosen one can’t', () => {
    const wrong = { ...draft, dateFormat: 'MM/DD/YYYY' as const };
    const issue = issuesOf(wrong, file).find((i) => i.section === 'format')!;
    expect(issue).toMatchObject({ sev: 'error', kind: 'invalid', message: 'The MM/DD/YYYY format can’t read the dates in this file, such as 14/03/2022.' });
    expect(issue.fix?.label).toBe('Use DD/MM/YYYY');
    expect(issue.fix?.apply(wrong).dateFormat).toBe('DD/MM/YYYY');
  });

  it('flags a single date no format reads', () => {
    const broken = { ...file, table: { ...file.table, rows: [...file.table.rows, { Datum: 'gisteren', Slot: '0,09', Volume: '1' }] } };
    expect(messages(draft, broken)).toContain('The DD/MM/YYYY format can’t read the dates in this file, such as gisteren.');
  });
});

describe('ambiguous and unconvertible files', () => {
  it('leaves the date format open when DD/MM and MM/DD both fit, and warns once one is chosen', () => {
    const csv = 'Date;Price\n03/04/2022;1,5\n05/06/2022;1,6';
    const { file, draft } = openPriceFile('ADA-EUR.csv', csv);
    expect(draft.dateFormat).toBeUndefined();
    expect(messages(draft, file)).toContain('Choose the date format the file uses.');
    // Until a format is picked, the date is a to-do on the checklist.
    expect(priceChecklist(issuesOf(draft, file)).find((i) => i.label === 'The date column')?.done).toBe(false);
    const chosen = { ...draft, dateFormat: 'DD/MM/YYYY' as const };
    expect(issuesOf(chosen, file).map((i) => i.sev)).toEqual(['warn']);
  });

  it('refuses a currency that can’t be converted', () => {
    const { file, draft } = openPriceFile('BTC-EUR.csv', YAHOO_CSV);
    const odd = { ...draft, currency: { mode: 'fixed' as const, value: 'XYZ' } };
    expect(issuesOf(odd, file)[0]).toMatchObject({ section: 'what', kind: 'invalid', field: 'currency' });
  });

  it('accepts a stablecoin currency', () => {
    const { file, draft } = openPriceFile('BTC-EUR.csv', YAHOO_CSV);
    expect(issuesOf({ ...draft, currency: { mode: 'fixed', value: 'usdt' } }, file)).toEqual([]);
  });
});
