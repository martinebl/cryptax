import { describe, it, expect } from 'vitest';
import type { NameHint, RoleMap } from '$lib/csv-editor/roles';
import {
  MATCH,
  assignRole,
  detectRoles,
  looksLikeCurrencyCodes,
  looksLikeDates,
  looksLikeNumbers,
  looksLikeTickers,
  normalizeHeader,
  setColumnRole,
} from '$lib/csv-editor/roles';
import { DAY_DATE_FORMATS } from '$lib/csv/dates';

type Role = 'date' | 'price';

const HINTS: NameHint<Role>[] = [
  { role: 'date', pattern: /^date$/, strength: MATCH.exact, certain: true, reason: 'Recognised by its name' },
  { role: 'price', pattern: /^close$/, strength: MATCH.exact, certain: true, reason: 'Close is used as the day’s price' },
  { role: 'price', pattern: /\bprice$/, strength: MATCH.qualified },
];

const VALUES: Record<string, string[]> = {
  Datum: ['28/01/2025', '29/01/2025'],
  Slot: ['0,1032', '0,1011'],
  Date: ['2024-01-01'],
  Close: ['39890.55'],
  Volume: ['1.204.551'],
};

const detect = (headers: string[], open: Role[] = ['date', 'price'], taken: string[] = []) =>
  detectRoles<Role>({
    headers,
    nameHints: HINTS,
    shapeHints: [
      { role: 'date', test: (v) => looksLikeDates(v, DAY_DATE_FORMATS), certain: true, reason: 'Its values look like dates' },
      { role: 'price', test: looksLikeNumbers, reason: 'Its values look like prices' },
    ],
    valuesOf: (c) => VALUES[c] ?? [],
    isOpen: (r) => open.includes(r),
    isTaken: (c) => taken.includes(c),
  });

describe('normalizeHeader', () => {
  it('splits words and drops bracketed qualifiers', () => {
    expect(normalizeHeader('Total (incl. fees)')).toBe('total');
    expect(normalizeHeader('created_at')).toBe('created at');
    expect(normalizeHeader('Adj Close')).toBe('adj close');
  });
});

describe('detectRoles', () => {
  it('sets roles recognised by name, with the reason', () => {
    expect(detect(['Date', 'Open', 'Close'])).toEqual([
      { column: 'Date', role: 'date', certain: true, reason: 'Recognised by its name' },
      { column: 'Close', role: 'price', certain: true, reason: 'Close is used as the day’s price' },
    ]);
  });

  it('falls back to value shapes, which may only suggest', () => {
    expect(detect(['Datum', 'Slot', 'Volume'])).toEqual([
      { column: 'Datum', role: 'date', certain: true, reason: 'Its values look like dates' },
      { column: 'Slot', role: 'price', certain: false, reason: 'Its values look like prices' },
    ]);
  });

  it('gives each role to one column, preferring a name match over a shape', () => {
    expect(detect(['Slot', 'Close']).map((d) => d.column)).toEqual(['Close']);
  });

  it('skips roles that are taken and columns that have one', () => {
    expect(detect(['Date', 'Close'], ['price'])).toHaveLength(1);
    expect(detect(['Date', 'Close'], ['date', 'price'], ['Close'])).toHaveLength(1);
  });
});

describe('assignRole and setColumnRole', () => {
  it('moves a role to its new column, so each role is on one column only', () => {
    expect(assignRole<Role>({ price: 'Close' }, 'Adj Close', 'price')).toEqual({ price: 'Adj Close' });
  });

  it('gives up the replaced role, or only that with null', () => {
    const map: RoleMap<Role> = { date: 'A', price: 'B' };
    expect(assignRole(map, 'A', 'price', 'date')).toEqual({ date: undefined, price: 'A' });
    expect(assignRole(map, 'A', null, 'date')).toEqual({ date: undefined, price: 'B' });
  });

  it('runs the side effects after giving a role', () => {
    type Draft = { roles: RoleMap<Role>; picked: boolean };
    const access = {
      read: (d: Draft) => d.roles,
      write: (d: Draft, roles: RoleMap<Role>) => ({ ...d, roles }),
      after: (d: Draft, role: Role) => (role === 'date' ? { ...d, picked: true } : d),
    };
    expect(setColumnRole<Draft, Role>({ roles: {}, picked: false }, 'Datum', 'date', undefined, access)).toEqual({ roles: { date: 'Datum' }, picked: true });
    expect(setColumnRole<Draft, Role>({ roles: { date: 'Datum' }, picked: false }, 'Datum', null, 'date', access).picked).toBe(false);
  });
});

describe('value shapes', () => {
  it('recognises dates, numbers, tickers and currency codes', () => {
    expect(looksLikeDates(['28/01/2025', ''], DAY_DATE_FORMATS)).toBe(true);
    expect(looksLikeDates(['39890.55'], DAY_DATE_FORMATS)).toBe(false);
    expect(looksLikeNumbers(['0,1032', '1.204.551', '-3'])).toBe(true);
    expect(looksLikeNumbers(['28/01/2025'])).toBe(false);
    expect(looksLikeTickers(['BTC', 'KAS'])).toBe(true);
    expect(looksLikeTickers(['Bitcoin'])).toBe(false);
    expect(looksLikeCurrencyCodes(['EUR', 'usd'])).toBe(true);
    expect(looksLikeCurrencyCodes(['BTC'])).toBe(false);
  });
});
