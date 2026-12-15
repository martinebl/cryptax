import type { CustomImporterConfig } from '$lib/types';
import type { ChecklistItem } from '$lib/csv-editor/issues';
import { isMissing } from '$lib/csv-editor/issues';
import type { ConfigIssue, IssueSection } from '$lib/importers/custom/validate-config';
import { isBlank } from '$lib/text';

export { editorStatus, sectionState, visibleIssues } from '$lib/csv-editor/issues';
export type { EditorStatus, SectionState } from '$lib/csv-editor/issues';

export type EditorMode = 'new' | 'edit' | 'duplicate';

/**
 * A brand-new importer starts gently: what isn't filled in yet is a to-do
 * list, not a list of errors, until the user tries to save.
 */
export const isGentle = (mode: EditorMode, saveAttempted: boolean): boolean => mode === 'new' && !saveAttempted;

const isFilled = (s: string | undefined): boolean => !isBlank(s);

/** What a new importer still needs, in step order, ticked off as it is filled in. */
export const checklist = (c: CustomImporterConfig, issues: readonly ConfigIssue[]): ChecklistItem<IssueSection>[] => {
  const noneMissingIn = (section: IssueSection) => !issues.some((i) => isMissing(i) && i.section === section);
  const priced = isFilled(c.columns.total) || isFilled(c.columns.price);
  return [
    { label: 'A name', done: isFilled(c.name), section: 'format' },
    {
      label: 'Columns for Date, Asset and Amount',
      done: isFilled(c.columns.date) && isFilled(c.columns.asset) && isFilled(c.columns.amount),
      section: 'columns',
    },
    { label: 'At least one date format', done: c.dateFormats.length > 0, section: 'dates' },
    { label: 'Where the transaction type comes from', done: noneMissingIn('type'), section: 'type' },
    ...(priced ? [{ label: 'The currency values are in', done: noneMissingIn('currencies'), section: 'currencies' as const }] : []),
  ];
};
