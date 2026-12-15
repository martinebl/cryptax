/** A preview row's place in the file and, when it fails or is skipped, how it is marked. */
export interface PreviewLine {
  /** 1-based line in the file. */
  line: number;
  /** `danger`: can't be read; `warning`: skipped; `muted`: ignored on purpose. Danger and warning rows get a note. */
  tone?: 'danger' | 'warning' | 'muted';
}

/** The cell padding of preview tables. */
export const PREVIEW_CELL = 'px-2 py-1.5 whitespace-nowrap';
