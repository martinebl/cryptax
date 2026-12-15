/**
 * Where a value the rows need comes from, such as a currency or an asset. Shared by the
 * CSV editors; each uses the modes that make sense for it.
 */
export type ValueSource =
  /** Nowhere: the file has no such value. */
  | { mode: 'none' }
  /** The same for every row, typed by the user. */
  | { mode: 'fixed'; value: string }
  /** A column of its own. */
  | { mode: 'column'; column: string }
  /** Written next to the number in the same cell: "500.00 DKK". */
  | { mode: 'embedded' }
  /** Read from the file's name: "BTC-EUR.csv". */
  | { mode: 'filename' };

export type ValueSourceMode = ValueSource['mode'];
