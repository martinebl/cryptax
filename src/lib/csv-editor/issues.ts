/**
 * The validation model both CSV editors share: every problem is an issue tagged with
 * the section it belongs to, and the editor shows them gently until the first save.
 */

/** A one-click repair offered next to an issue: "Use decimal comma". Pure, so it can be tested. */
export interface IssueFix<D> {
  label: string;
  apply: (draft: D) => D;
}

export interface EditorIssue<S extends string, D = never> {
  /** Errors block saving; warnings never do. */
  sev: 'error' | 'warn';
  /** For errors: `missing` = not filled in yet, `invalid` = filled in but wrong. */
  kind?: 'missing' | 'invalid';
  section: S;
  /** The form field to mark, when the issue is about one. */
  field?: string;
  message: string;
  fix?: IssueFix<D>;
}

export const missingIssue = <S extends string, D = never>(section: S, message: string): EditorIssue<S, D> =>
  ({ sev: 'error', kind: 'missing', section, message });

export const invalidIssue = <S extends string, D = never>(section: S, message: string, fix?: IssueFix<D>): EditorIssue<S, D> =>
  ({ sev: 'error', kind: 'invalid', section, message, ...(fix ? { fix } : {}) });

export const warning = <S extends string, D = never>(section: S, message: string, fix?: IssueFix<D>): EditorIssue<S, D> =>
  ({ sev: 'warn', section, message, ...(fix ? { fix } : {}) });

type AnyIssue = EditorIssue<string, unknown>;

export const isMissing = (i: Pick<AnyIssue, 'sev' | 'kind'>): boolean => i.sev === 'error' && i.kind === 'missing';

const countBySeverity = (issues: readonly Pick<AnyIssue, 'sev'>[]) => ({
  errors: issues.filter((i) => i.sev === 'error').length,
  warnings: issues.filter((i) => i.sev === 'warn').length,
});

/** Issues to show now: while gentle, what isn't filled in yet stays a to-do. Invalid errors and warnings always show. */
export const visibleIssues = <I extends Pick<AnyIssue, 'sev' | 'kind'>>(issues: readonly I[], gentle: boolean): I[] =>
  issues.filter((i) => !(gentle && isMissing(i)));

export interface SectionState {
  tone: 'problems' | 'warnings' | 'todo' | 'done';
  count: number;
}

/** The badge on a section header: shown errors, else warnings, else hidden to-dos, else done. */
export const sectionState = <S extends string>(
  issues: readonly Pick<EditorIssue<S, unknown>, 'sev' | 'kind' | 'section'>[],
  gentle: boolean,
  section: S,
): SectionState => {
  const inSection = issues.filter((i) => i.section === section);
  const shown = visibleIssues(inSection, gentle);
  const { errors, warnings } = countBySeverity(shown);
  const todo = inSection.length - shown.length;
  if (errors > 0) return { tone: 'problems', count: errors };
  if (warnings > 0) return { tone: 'warnings', count: warnings };
  if (todo > 0) return { tone: 'todo', count: todo };
  return { tone: 'done', count: 0 };
};

/** A line of the gentle to-do list, ticked off as it is filled in. */
export interface ChecklistItem<S extends string = string> {
  label: string;
  done: boolean;
  section: S;
}

export interface EditorStatus {
  tone: 'problems' | 'todo' | 'warnings' | 'ready';
  errors: number;
  warnings: number;
  done: number;
  total: number;
}

/** The Status panel's headline, from all issues, the ones shown, and the gentle checklist (empty when not gentle). */
export const editorStatus = (
  issues: readonly Pick<AnyIssue, 'sev' | 'kind'>[],
  shown: readonly Pick<AnyIssue, 'sev' | 'kind'>[],
  items: readonly ChecklistItem[],
): EditorStatus => {
  const { errors, warnings } = countBySeverity(shown);
  const counts = { errors, warnings, done: items.filter((i) => i.done).length, total: items.length };
  const hiddenMissing = issues.some(isMissing) && !shown.some(isMissing);
  if (errors > 0) return { tone: 'problems', ...counts };
  if (hiddenMissing) return { tone: 'todo', ...counts };
  if (warnings > 0) return { tone: 'warnings', ...counts };
  return { tone: 'ready', ...counts };
};
