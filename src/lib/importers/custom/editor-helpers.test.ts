import { describe, it, expect } from 'vitest';
import { emptyConfig, duplicateConfig } from '$lib/importers/custom/editor-helpers';
import type { CustomImporterConfig } from '$lib/types';

describe('emptyConfig', () => {
  it('creates a fresh draft with the given id and sensible defaults', () => {
    const c = emptyConfig('id-1');
    expect(c).toMatchObject({
      schemaVersion: 1, id: 'id-1', name: '', header: { mode: 'auto' }, delimiter: ',',
      decimalSeparator: '.', dateFormats: [], type: { mode: 'column', rules: [] }, preprocessors: [],
      // Most exports write the currency next to the number ("0.002 EUR").
      quoteCurrency: { mode: 'embedded' },
    });
  });

  it('selects no date format: one is picked from the sample, or by the user', () => {
    expect(emptyConfig('id-1').dateFormats).toEqual([]);
  });
});

describe('duplicateConfig', () => {
  it('copies a config under a new id and a free "(copy)" name', () => {
    const source: CustomImporterConfig = { ...emptyConfig('src'), name: 'Ledger', columns: { date: 'D', asset: 'A', amount: 'Q' } };
    const copy = duplicateConfig(source, 'new-id', ['Ledger', 'Ledger (copy)']);
    expect(copy).toMatchObject({ id: 'new-id', name: 'Ledger (copy 2)', columns: { date: 'D', asset: 'A', amount: 'Q' } });
    expect(copy.columns).not.toBe(source.columns);
  });
});
