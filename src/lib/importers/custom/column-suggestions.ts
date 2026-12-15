import type { CustomImporterConfig } from '$lib/types';
import { columnForRole, rolesForColumn, setRole } from '$lib/importers/custom/column-roles';
import type { ColumnRole } from '$lib/importers/custom/column-roles';
import type { NameHint } from '$lib/csv-editor/roles';
import { MATCH, detectRoles, matchHeader } from '$lib/csv-editor/roles';

const { exact: EXACT, starts: STARTS, qualified: QUALIFIED, contains: CONTAINS } = MATCH;

const CURRENCY_WORD = '(currency|unit|ticker|symbol|asset|coin)';
const DATE_WORD = '(date|time|timestamp|datetime)';
const FEE_WORD = '(fees?|commission)';
const AMOUNT_WORD = '(amount|quantity|qty|size|volume)';

type Hint = NameHint<ColumnRole>;

const hint = (role: ColumnRole, pattern: RegExp, strength: number): Hint => ({ role, pattern, strength });

/**
 * Ordered: a header takes the role of the first pattern it matches. The order settles look-alikes:
 * - a currency word at the end makes a quote or fee currency ("Price Currency", "Fee Asset");
 * - otherwise the last word names the thing and earlier words only qualify it, so "Total Fee" is a
 *   fee, "Value Date" a date and "Coin Amount" an amount;
 * - "Countervalue at Operation Date" is the exception: a value at a date, so it comes first.
 */
const HINTS: readonly Hint[] = [
  hint('quoteCurrency', new RegExp(`^(price|quote|countervalue|counter value|fiat|total|value)\\b.*\\b${CURRENCY_WORD}$`), STARTS),
  hint('quoteCurrency', /^quote\b/, STARTS),
  hint('feeCurrency', new RegExp(`^${FEE_WORD}\\b.*\\b${CURRENCY_WORD}$`), STARTS),
  hint('total', /^(countervalue|counter value)\b/, QUALIFIED),
  hint('fee', new RegExp(`^${FEE_WORD}$`), EXACT),
  hint('fee', new RegExp(`\\b${FEE_WORD}$`), QUALIFIED),
  hint('date', /^(date|time|timestamp|datetime|date time)$/, EXACT),
  hint('date', new RegExp(`\\b${DATE_WORD}$`), QUALIFIED),
  hint('date', /^(created|executed|filled|settled|updated)( (at|on|time|date))?$/, QUALIFIED),
  hint('total', /^total$/, EXACT),
  hint('total', /^total\b/, STARTS),
  hint('total', /^(subtotal|value|proceeds|cost)\b/, QUALIFIED),
  hint('fee', new RegExp(`^${FEE_WORD}\\b`), STARTS),
  hint('fee', new RegExp(`\\b${FEE_WORD}\\b`), CONTAINS),
  hint('date', new RegExp(`\\b${DATE_WORD}\\b`), CONTAINS),
  hint('type', /^(type|side|kind|action|operation|category)$/, EXACT),
  hint('type', /\b(type|side)$/, QUALIFIED),
  hint('price', /^(price|unit price|rate|spot price)$/, EXACT),
  hint('price', /^price\b/, STARTS),
  hint('price', /\bprice$/, QUALIFIED),
  hint('amount', new RegExp(`^${AMOUNT_WORD}$`), EXACT),
  hint('amount', new RegExp(`\\b${AMOUNT_WORD}$`), QUALIFIED),
  hint('asset', /^(asset|coin|currency|symbol|ticker|token|crypto|cryptocurrency|instrument)$/, EXACT),
  hint('asset', /\b(asset|coin|currency|ticker|symbol|token|unit)\b/, CONTAINS),
  hint('amount', new RegExp(`\\b${AMOUNT_WORD}\\b`), CONTAINS),
  hint('txId', /^(txid|tx id|tx hash|hash|id|reference|ref)$/, EXACT),
  hint('txId', /\b(transaction|trade|order|tx|operation) (id|hash|reference)$|\b(txid|hash)\b/, QUALIFIED),
  hint('notes', /^(notes?|description|memo|comments?|remarks?)$/, EXACT),
];

/** The role a header's name suggests, if any. */
export const guessRole = (header: string): ColumnRole | undefined => matchHeader(HINTS, header)?.role;

/**
 * A role the editor may fill in: not taken yet, and not set another way by the user (a fixed
 * type or currency). Reading the quote currency from the value is only the default, so a quote
 * currency column may replace it.
 */
const isOpen = (c: CustomImporterConfig, role: ColumnRole): boolean => {
  if (columnForRole(c, role) !== undefined) return false;
  if (role === 'type') return c.type.mode === 'column';
  if (role === 'quoteCurrency') return c.quoteCurrency?.mode !== 'fixed';
  if (role === 'feeCurrency') return c.feeCurrency === undefined || c.feeCurrency.mode === 'column';
  return true;
};

export interface ColumnSuggestion {
  column: string;
  role: ColumnRole;
}

/**
 * Roles to suggest for headers without one, guessed from their names. Each open role goes to
 * its best-matching header (the first on a tie); the result is in header order.
 */
export const suggestRoles = (c: CustomImporterConfig, headers: readonly string[]): ColumnSuggestion[] =>
  detectRoles({
    headers,
    nameHints: HINTS,
    isOpen: (role) => isOpen(c, role),
    isTaken: (column) => rolesForColumn(c, column).length > 0,
  }).map(({ column, role }) => ({ column, role }));

/** Gives every suggested column its role, through `setRole` so required columns stay in step. */
export const applySuggestions = (c: CustomImporterConfig, suggestions: readonly ColumnSuggestion[]): CustomImporterConfig =>
  suggestions.reduce((acc, { column, role }) => setRole(acc, column, role), c);

/**
 * A sample header to use for a column the sample lacks (a typo or a renamed header). Prefers an
 * unused header whose name suggests one of the column's roles ("Quantity" → "Qty"), then one
 * that starts with the column's first word ("Account ID" → "Account").
 */
export const suggestHeader = (c: CustomImporterConfig, column: string, sampleHeaders: readonly string[]): string | undefined => {
  const unused = sampleHeaders.filter((h) => h !== column && rolesForColumn(c, h).length === 0);
  const roles = new Set(rolesForColumn(c, column));
  const byRole = unused.find((h) => {
    const role = guessRole(h);
    return role !== undefined && roles.has(role);
  });
  const firstWord = column.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  return byRole ?? (firstWord === '' ? undefined : unused.find((h) => h.toLowerCase().startsWith(firstWord)));
};
