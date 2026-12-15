import type { EditorIssue } from '$lib/csv-editor';
import type { Delimiter } from '$lib/csv';
import type { Tone } from '$lib/components/common/styles';

type Sev = EditorIssue<string>['sev'];

/** How an issue of each severity is marked. */
export const SEV_ICON: Record<Sev, string> = { error: '✕', warn: '⚠' };
export const SEV_TONE: Record<Sev, Extract<Tone, 'danger' | 'warning'>> = { error: 'danger', warn: 'warning' };

export const DELIMITER_LABELS: Record<Delimiter, string> = {
  ',': 'comma-separated',
  ';': 'semicolon-separated',
  '\t': 'tab-separated',
};

/** A section's anchor, for links from the status panel and the problem boxes. */
export const sectionHref = (id: string): string => `#${id}`;
