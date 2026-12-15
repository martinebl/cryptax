import type { DecimalSeparator } from '$lib/csv/numbers';
import { decimalMisread } from '$lib/csv/numbers';
import type { IssueFix } from '$lib/csv-editor/issues';
import { formatPrice } from '$lib/text';

/**
 * Checks of the file's values against the editor's settings, worded the same in both editors.
 * Each page decides how severe they are.
 */

const SEPARATOR_WORD: Record<DecimalSeparator, string> = { '.': 'point', ',': 'comma' };

export interface CheckResult<D> {
  message: string;
  fix?: IssueFix<D>;
}

/**
 * "Prices like 0,1032 use a decimal comma. Read with a decimal point, 0,1032 becomes 1,032.00."
 * `subject` names the values ("Prices", "Values"); `withSeparator` sets the separator on the draft.
 */
export const checkDecimalSeparator = <D>(
  values: readonly string[],
  chosen: DecimalSeparator,
  subject: string,
  withSeparator: (draft: D, separator: DecimalSeparator) => D,
): CheckResult<D> | undefined => {
  const misread = decimalMisread(values, chosen);
  if (!misread) return undefined;
  const becomes = misread.misreadAs ? `, ${misread.value} becomes ${formatPrice(misread.misreadAs)}` : `, ${misread.value} can’t be read`;
  return {
    message: `${subject} like ${misread.value} use a decimal ${SEPARATOR_WORD[misread.suggested]}. Read with a decimal ${SEPARATOR_WORD[chosen]}${becomes}.`,
    fix: { label: `Use decimal ${SEPARATOR_WORD[misread.suggested]}`, apply: (d) => withSeparator(d, misread.suggested) },
  };
};

/** Shown while a day-first or month-first format is chosen and both read every date. */
export const DAY_MONTH_WARNING =
  'Every date in this file has a day of 12 or less, so DD/MM and MM/DD both fit. Check a date in the preview against the file.';
