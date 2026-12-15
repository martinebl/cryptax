/** One row of the Columns table, as the shared table draws it. Pages may add their own fields. */
export interface ColumnView<R extends string> {
  name: string;
  /** The role the column has; undefined when it is ignored. */
  role: R | undefined;
  /** Why the role was set, or anything else to say under the column name. */
  note?: string;
  /** A role the column looks like it holds, offered with one click. */
  suggestion?: R;
  /** Tint the row as a warning (a column the file lacks). */
  warn?: boolean;
}

export interface RoleOption<R extends string> {
  value: R;
  label: string;
}

/** The first `n` values of a column joined for the table: "39890.55 · 41322.87 · 38921.04". */
export const firstValues = (rows: readonly Record<string, string>[], column: string, n: number): string =>
  rows.slice(0, n).map((r) => (r[column] ?? '').trim() || '(blank)').join(' · ');

/** One role in "What each role means". */
export interface RoleGuideEntry {
  label: string;
  required: boolean;
  text: string;
  /** Shown when the user's own file has no value for the role; none for "Ignored". */
  example?: string;
  /** The column with the role, whose first value replaces the example. */
  column?: string;
}
