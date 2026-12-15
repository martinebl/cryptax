export {
  editorStatus,
  invalidIssue,
  isMissing,
  missingIssue,
  sectionState,
  visibleIssues,
  warning,
} from '$lib/csv-editor/issues';
export type { ChecklistItem, EditorIssue, EditorStatus, IssueFix, SectionState } from '$lib/csv-editor/issues';
export {
  MATCH,
  assignRole,
  detectRoles,
  looksLikeCurrencyCodes,
  looksLikeDates,
  looksLikeNumbers,
  looksLikeTickers,
  matchHeader,
  normalizeHeader,
  rolesOf,
  setColumnRole,
} from '$lib/csv-editor/roles';
export type { DetectedRole, NameHint, RoleAccess, RoleMap, ShapeHint } from '$lib/csv-editor/roles';
export { readFileName, resolveSource, sourceForMode } from '$lib/csv-editor/value-source';
export type { FileNameValues, SourceInput } from '$lib/csv-editor/value-source';
export { DAY_MONTH_WARNING, checkDecimalSeparator } from '$lib/csv-editor/checks';
export type { CheckResult } from '$lib/csv-editor/checks';
