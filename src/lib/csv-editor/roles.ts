import type { DateFormatId } from '$lib/types';
import { readsDate } from '$lib/csv/dates';
import { looksNumeric } from '$lib/csv/numbers';
import { isIsoFiat } from '$lib/converters/fiat-currencies';

/**
 * Working out what each column of a CSV holds, for both editors. Each page passes its own
 * roles and name dictionary; the matching, the value shapes and the "one column per role"
 * rule are the same.
 */

const words = (header: string): string =>
  header.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Lowercase words only, without bracketed qualifiers: "Total (incl. fees)" → "total",
 * "created_at" → "created at", "feeCurrency" → "fee currency".
 */
export const normalizeHeader = (header: string): string => words(header.replace(/\([^)]*\)/g, ' ')) || words(header);

/**
 * How closely a header matches a pattern, lower is better. When several headers point to one role,
 * the strongest match gets it (the leftmost on a tie): "Date" beats "Value Date".
 */
export const MATCH = { exact: 0, starts: 1, qualified: 2, contains: 3 } as const;

/** Recognising a column by its value shape ranks after any name match. */
const SHAPE_STRENGTH = 10;

/** A pattern on a normalized header name that points to a role. */
export interface NameHint<R extends string> {
  role: R;
  pattern: RegExp;
  strength: number;
  /** Set the role right away instead of only suggesting it. */
  certain?: boolean;
  /** Why, shown under the column name when the role is set. */
  reason?: string;
}

/** A test on a column's values that points to a role. */
export interface ShapeHint<R extends string> {
  role: R;
  /** `column` is the header, for hints that rule some names out. */
  test: (values: readonly string[], column: string) => boolean;
  certain?: boolean;
  reason: string;
}

export interface DetectedRole<R extends string> {
  column: string;
  role: R;
  /** Set right away; otherwise only offered as a suggestion. */
  certain: boolean;
  reason: string | undefined;
}

/** The first hint a header matches, in dictionary order. */
export const matchHeader = <R extends string>(hints: readonly NameHint<R>[], header: string): NameHint<R> | undefined => {
  const n = normalizeHeader(header);
  return hints.find(({ pattern }) => pattern.test(n));
};

interface DetectOptions<R extends string> {
  headers: readonly string[];
  nameHints: readonly NameHint<R>[];
  shapeHints?: readonly ShapeHint<R>[];
  /** A column's values; only needed with shape hints. */
  valuesOf?: (column: string) => readonly string[];
  /** Roles that may still be given out. */
  isOpen: (role: R) => boolean;
  /** Columns that already have a role and so get none. */
  isTaken: (column: string) => boolean;
}

/**
 * One role per open role, to its best-matching column: by name first, then by value shape.
 * The result is in header order.
 */
export const detectRoles = <R extends string>(o: DetectOptions<R>): DetectedRole<R>[] => {
  const candidates = o.headers.flatMap((column, order) => {
    if (o.isTaken(column)) return [];
    const byName = matchHeader(o.nameHints, column);
    if (byName) {
      return o.isOpen(byName.role)
        ? [{ column, order, role: byName.role, strength: byName.strength, certain: byName.certain ?? false, reason: byName.reason }]
        : [];
    }
    const values = o.valuesOf?.(column) ?? [];
    const shape = (o.shapeHints ?? []).find((s) => o.isOpen(s.role) && s.test(values, column));
    return shape ? [{ column, order, role: shape.role, strength: SHAPE_STRENGTH, certain: shape.certain ?? false, reason: shape.reason }] : [];
  });
  // Worst first, so the best candidate for each role is the last one written into the map.
  const best = new Map(
    [...candidates].sort((a, b) => b.strength - a.strength || b.order - a.order).map((x) => [x.role, x] as const),
  );
  return [...best.values()]
    .sort((a, b) => a.order - b.order)
    .map(({ column, role, certain, reason }) => ({ column, role, certain, reason }));
};

/** Which column holds each role. */
export type RoleMap<R extends string> = Partial<Record<R, string>>;

/** The roles a column holds, in the given order. */
export const rolesOf = <R extends string>(map: RoleMap<R>, roles: readonly R[], column: string): R[] =>
  roles.filter((r) => map[r] === column);

/**
 * Gives `column` the role `role`. Each role is on one column only, so it leaves the column that had it.
 * `replacing` is the role the column gives up for it; `role: null` only gives that up.
 */
export const assignRole = <R extends string>(map: RoleMap<R>, column: string, role: R | null, replacing?: R): RoleMap<R> => {
  const cleared: RoleMap<R> = replacing !== undefined && map[replacing] === column ? { ...map, [replacing]: undefined } : { ...map };
  return role === null ? cleared : { ...cleared, [role]: column };
};

/** How a page reads and writes the role map in its own draft, and what giving a role sets off. */
export interface RoleAccess<D, R extends string> {
  read: (draft: D) => RoleMap<R>;
  write: (draft: D, map: RoleMap<R>) => D;
  /** Side effects of giving a column a role: the Date role picks a date format, Asset switches its source to the column. */
  after?: (draft: D, role: R) => D;
}

/** Gives `column` the role `role` in a page's draft (see `assignRole`), then runs the page's side effects. */
export const setColumnRole = <D, R extends string>(
  draft: D,
  column: string,
  role: R | null,
  replacing: R | undefined,
  access: RoleAccess<D, R>,
): D => {
  const next = access.write(draft, assignRole(access.read(draft), column, role, replacing));
  return role !== null && access.after ? access.after(next, role) : next;
};

// ── Value shapes ───────────────────────────────────────────────────────────

const filled = (values: readonly string[]): string[] => values.map((v) => v.trim()).filter((v) => v !== '');

/** One of the formats reads every value as a date. */
export const looksLikeDates = (values: readonly string[], formats: readonly DateFormatId[]): boolean => {
  const cells = filled(values);
  return cells.length > 0 && formats.some((f) => cells.every((v) => readsDate(v, f, 'utc')));
};

/** Every value is a plain number, in either decimal notation. */
export const looksLikeNumbers = (values: readonly string[]): boolean => {
  const cells = filled(values);
  return cells.length > 0 && cells.every(looksNumeric);
};

/** Every value is a short code of capitals and digits: BTC, ETH, 1INCH. */
export const looksLikeTickers = (values: readonly string[]): boolean => {
  const cells = filled(values);
  return cells.length > 0 && cells.every((v) => /^[A-Z0-9]{2,10}$/.test(v));
};

/** Every value is an ISO 4217 currency code. */
export const looksLikeCurrencyCodes = (values: readonly string[]): boolean => {
  const cells = filled(values);
  return cells.length > 0 && cells.every((v) => /^[A-Za-z]{3}$/.test(v) && isIsoFiat(v));
};
