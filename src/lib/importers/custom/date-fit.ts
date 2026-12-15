import type { CustomImporterConfig } from '$lib/types';
import type { Table } from '$lib/csv/table';
import { columnValues } from '$lib/csv/table';
import type { DateFit } from '$lib/csv/dates';
import { IMPORTER_DATE_FORMATS, fitDateFormat, readsDate } from '$lib/csv/dates';

const dateValues = (config: CustomImporterConfig, table: Table): string[] =>
  config.columns.date ? columnValues(table, config.columns.date) : [];

/** How the formats the importer offers fit the sample's dates: the editor marks fitting ones with ✓. */
export const sampleDateFit = (config: CustomImporterConfig, table: Table): DateFit =>
  fitDateFormat(dateValues(config, table), IMPORTER_DATE_FORMATS, config.timezone, 'ordered');

/** Formats that read every readable date in the sample. */
export const fittingDateFormats = (config: CustomImporterConfig, table: Table) => sampleDateFit(config, table).fitting;

const readByOneOf = (config: CustomImporterConfig, d: string): boolean =>
  config.dateFormats.some((f) => readsDate(d, f, config.timezone));

const isReadable = (config: CustomImporterConfig, d: string): boolean =>
  d !== '' && IMPORTER_DATE_FORMATS.some((f) => readsDate(d, f, config.timezone));

/** The first readable date in the sample that none of the selected formats reads. */
export const unreadDate = (config: CustomImporterConfig, table: Table): string | undefined =>
  dateValues(config, table).find((d) => isReadable(config, d) && !readByOneOf(config, d));

/**
 * Puts a format that reads the sample's dates first when the selected ones can't read them all,
 * if the detection picked one. Formats already selected stay. Returns the same config when nothing changes.
 */
export const fitDateFormats = (config: CustomImporterConfig, table: Table): CustomImporterConfig => {
  if (unreadDate(config, table) === undefined) return config;
  const { picked } = sampleDateFit(config, table);
  return picked ? { ...config, dateFormats: [picked, ...config.dateFormats] } : config;
};
