import type { CustomImporterConfig } from '$lib/types';

/** A blank draft for the importer editor. */
export const emptyConfig = (id: string): CustomImporterConfig => ({
  schemaVersion: 1,
  id,
  name: '',
  header: { mode: 'auto' },
  requiredColumns: [],
  delimiter: ',',
  decimalSeparator: '.',
  // None until a sample's dates pick one, or the user does: guessing would only hide the to-do.
  dateFormats: [],
  timezone: 'utc',
  columns: { date: '', asset: '', amount: '' },
  type: { mode: 'column', rules: [] },
  // Most exports write the currency next to the number ("0.002 EUR"); a plain number gets a warning.
  quoteCurrency: { mode: 'embedded' },
  preprocessors: [],
});

const freeName = (base: string, takenNames: readonly string[]): string => {
  const taken = new Set(takenNames.map((n) => n.toLowerCase()));
  const candidates = [`${base} (copy)`, ...Array.from({ length: 98 }, (_, i) => `${base} (copy ${i + 2})`)];
  return candidates.find((c) => !taken.has(c.toLowerCase())) ?? `${base} (copy ${Date.now()})`;
};

/** Deep-copies a config (e.g. a built-in) into an editable user config. */
export const duplicateConfig = (
  source: CustomImporterConfig,
  id: string,
  takenNames: readonly string[],
): CustomImporterConfig => ({
  ...structuredClone(source),
  id,
  name: freeName(source.name, takenNames),
});
