export { readTable, readHeaders, columnValues } from '$lib/csv/table';
export type { Table, TableOptions } from '$lib/csv/table';
export { guessDelimiter } from '$lib/csv/delimiter';
export type { Delimiter } from '$lib/csv/delimiter';
export {
  parseDecimal,
  parseMoneyCell,
  decimalMisread,
  detectDecimalSeparator,
  looksNumeric,
  otherSeparator,
} from '$lib/csv/numbers';
export type { DecimalSeparator, DecimalMisread } from '$lib/csv/numbers';
export {
  DATE_FORMAT_LABELS,
  DAY_DATE_FORMATS,
  IMPORTER_DATE_FORMATS,
  fitDateFormat,
  formatsThatRead,
  isDayFirst,
  parseDateWithFormats,
  readDay,
  readsDate,
} from '$lib/csv/dates';
export type { DateFit, Timezone } from '$lib/csv/dates';
