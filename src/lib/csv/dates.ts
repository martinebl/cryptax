import type { DateFormatId } from '$lib/types';
import { parseIsoTimestamp } from '$lib/importers/csv-util';

export type Timezone = 'utc' | 'local';

interface DateParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const num = (s: string | undefined): number => Number(s ?? '0');

/** Builds date parts from named regex groups. `mon` (a month name) wins over `m`. */
const partsFromGroups = (g: Record<string, string | undefined>): DateParts => ({
  year: num(g.y),
  month: g.mon !== undefined ? MONTHS.indexOf(g.mon.slice(0, 3).toLowerCase()) + 1 : num(g.m),
  day: num(g.d),
  hour: num(g.h),
  minute: num(g.min),
  second: num(g.s),
});

interface PatternFormat {
  re: RegExp;
  /** Set when the format itself fixes the zone, overriding the config's timezone. */
  forceUtc?: boolean;
}

const TIME = String.raw`(?<h>\d{1,2}):(?<min>\d{2})`;
const TIME_S = String.raw`${TIME}:(?<s>\d{2})`;
const OPTIONAL_S = String.raw`(?::(?<s>\d{2}))?`;
const DMY = (sep: string) => String.raw`(?<d>\d{1,2})${sep}(?<m>\d{1,2})${sep}(?<y>\d{4})`;
const MDY = (sep: string) => String.raw`(?<m>\d{1,2})${sep}(?<d>\d{1,2})${sep}(?<y>\d{4})`;
const YMD = String.raw`(?<y>\d{4})-(?<m>\d{2})-(?<d>\d{2})`;

const PATTERNS: Partial<Record<DateFormatId, PatternFormat>> = {
  'YYYY-MM-DD HH:mm:ss': { re: new RegExp(`^${YMD} ${TIME_S}$`) },
  'YYYY-MM-DD HH:mm:ss UTC': { re: new RegExp(`^${YMD} ${TIME_S} UTC$`), forceUtc: true },
  'DD/MM/YYYY HH:mm': { re: new RegExp(`^${DMY('/')} ${TIME}${OPTIONAL_S}$`) },
  'MM/DD/YYYY HH:mm': { re: new RegExp(`^${MDY('/')} ${TIME}${OPTIONAL_S}$`) },
  'DD.MM.YYYY HH:mm': { re: new RegExp(String.raw`^${DMY(String.raw`\.`)} ${TIME}${OPTIONAL_S}$`) },
  'D MMM YYYY, HH:mm[:ss]': {
    re: new RegExp(String.raw`^(?<d>\d{1,2}) (?<mon>[A-Za-z]{3,9}) (?<y>\d{4}),? ${TIME}${OPTIONAL_S}$`),
  },
  'YYYY-MM-DD': { re: new RegExp(`^${YMD}$`) },
  'MMM D, YYYY': { re: new RegExp(String.raw`^(?<mon>[A-Za-z]{3,9}) (?<d>\d{1,2}), (?<y>\d{4})$`) },
  'DD/MM/YYYY': { re: new RegExp(`^${DMY('/')}$`) },
  'MM/DD/YYYY': { re: new RegExp(`^${MDY('/')}$`) },
  'DD.MM.YYYY': { re: new RegExp(String.raw`^${DMY(String.raw`\.`)}$`) },
};

/** The one registry of date formats: what each is called in the editors. */
export const DATE_FORMAT_LABELS: Record<DateFormatId, string> = {
  iso: 'iso',
  'YYYY-MM-DD HH:mm:ss': 'YYYY-MM-DD HH:mm:ss',
  'YYYY-MM-DD HH:mm:ss UTC': 'YYYY-MM-DD HH:mm:ss UTC',
  'DD/MM/YYYY HH:mm': 'DD/MM/YYYY HH:mm',
  'MM/DD/YYYY HH:mm': 'MM/DD/YYYY HH:mm',
  'DD.MM.YYYY HH:mm': 'DD.MM.YYYY HH:mm',
  'D MMM YYYY, HH:mm[:ss]': 'D MMM YYYY, HH:mm[:ss]',
  'unix-s': 'Unix seconds',
  'unix-ms': 'Unix milliseconds',
  'YYYY-MM-DD': 'YYYY-MM-DD',
  'MMM D, YYYY': 'Apr 1, 2026',
  'DD/MM/YYYY': 'DD/MM/YYYY',
  'MM/DD/YYYY': 'MM/DD/YYYY',
  'DD.MM.YYYY': 'DD.MM.YYYY',
};

/** What the CSV importer offers: date and time formats, for one transaction per row. */
export const IMPORTER_DATE_FORMATS: readonly DateFormatId[] = [
  'iso',
  'YYYY-MM-DD HH:mm:ss',
  'YYYY-MM-DD HH:mm:ss UTC',
  'DD/MM/YYYY HH:mm',
  'MM/DD/YYYY HH:mm',
  'DD.MM.YYYY HH:mm',
  'D MMM YYYY, HH:mm[:ss]',
  'unix-s',
  'unix-ms',
];

/** What daily data (prices) offers: one value per day, no time. */
export const DAY_DATE_FORMATS: readonly DateFormatId[] = [
  'YYYY-MM-DD',
  'MMM D, YYYY',
  'DD/MM/YYYY',
  'MM/DD/YYYY',
  'DD.MM.YYYY',
  'unix-s',
];

/** Formats with a time of day; day-first and month-first pairs that read 07/03 differently. */
const DAY_MONTH_PAIRS: readonly (readonly [DateFormatId, DateFormatId])[] = [
  ['DD/MM/YYYY HH:mm', 'MM/DD/YYYY HH:mm'],
  ['DD/MM/YYYY', 'MM/DD/YYYY'],
];

/** Formats that write the day before the month. */
export const isDayFirst = (format: DateFormatId): boolean => format.startsWith('DD');

/** Builds the Date and rejects rollover (e.g. 31 Feb → 3 Mar) by reading the parts back. */
const toDate = (p: DateParts, utc: boolean): Date | undefined => {
  const date = utc
    ? new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second))
    : new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const readBack: DateParts = utc
    ? {
        year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate(),
        hour: date.getUTCHours(), minute: date.getUTCMinutes(), second: date.getUTCSeconds(),
      }
    : {
        year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(),
        hour: date.getHours(), minute: date.getMinutes(), second: date.getSeconds(),
      };
  const matches = (Object.keys(p) as (keyof DateParts)[]).every((k) => p[k] === readBack[k]);
  return matches ? date : undefined;
};

/**
 * Unix times of plausible length only (1973 onwards), so a column of prices or
 * volumes isn't mistaken for dates.
 */
const UNIX_SECONDS = /^\d{9,10}$/;
const UNIX_MILLIS = /^\d{12,13}$/;

const parseUnix = (raw: string, pattern: RegExp, multiplier: number): Date | undefined =>
  pattern.test(raw) ? new Date(Number(raw) * multiplier) : undefined;

const tryFormat = (raw: string, format: DateFormatId, timezone: Timezone): Date | undefined => {
  if (format === 'iso') {
    try {
      return parseIsoTimestamp(raw, 'ISO');
    } catch {
      return undefined;
    }
  }
  if (format === 'unix-s') return parseUnix(raw, UNIX_SECONDS, 1000);
  if (format === 'unix-ms') return parseUnix(raw, UNIX_MILLIS, 1);

  const pattern = PATTERNS[format];
  const groups = pattern?.re.exec(raw)?.groups;
  return pattern && groups
    ? toDate(partsFromGroups(groups), pattern.forceUtc === true || timezone === 'utc')
    : undefined;
};

/**
 * Parses `raw` with the first matching format. Never falls back to
 * `new Date(raw)`: non-ISO parsing is engine-dependent and breaks in WebKit
 * (Tauri on Linux). Throws when no format matches or the parts are out of range.
 */
export function parseDateWithFormats(
  raw: string,
  formats: readonly DateFormatId[],
  timezone: Timezone,
): Date {
  const trimmed = (raw ?? '').trim();
  const date = formats.reduce<Date | undefined>(
    (found, format) => found ?? tryFormat(trimmed, format, timezone),
    undefined,
  );
  if (!date) {
    throw new Error(`Unrecognized date "${raw}" (expected ${formats.join(' or ')})`);
  }
  return date;
}

/** Whether a single format reads `raw`. */
export const readsDate = (raw: string, format: DateFormatId, timezone: Timezone): boolean =>
  tryFormat((raw ?? '').trim(), format, timezone) !== undefined;

/** The UTC day of a date-only value, as YYYY-MM-DD; undefined when the format can't read it. */
export const readDay = (raw: string, format: DateFormatId): string | undefined =>
  tryFormat((raw ?? '').trim(), format, 'utc')?.toISOString().slice(0, 10);

/** Non-blank values that at least one of `formats` reads: a stray "n/a" shouldn't rule every format out. */
const readable = (values: readonly string[], formats: readonly DateFormatId[], timezone: Timezone): string[] =>
  values.filter((v) => v.trim() !== '' && formats.some((f) => readsDate(v, f, timezone)));

/** The formats, of those offered, that read every readable value. Empty when none are readable. */
export const formatsThatRead = (
  values: readonly string[],
  formats: readonly DateFormatId[],
  timezone: Timezone,
): DateFormatId[] => {
  const dates = readable(values, formats, timezone);
  return dates.length === 0 ? [] : formats.filter((f) => dates.every((d) => readsDate(d, f, timezone)));
};

/** Whether every format reads every value to the same instant; 07/03 is March or July depending on the format. */
const agree = (values: readonly string[], formats: readonly DateFormatId[], timezone: Timezone): boolean =>
  values.every((d) => new Set(formats.map((f) => parseDateWithFormats(d, [f], timezone).getTime())).size === 1);

export interface DateFit {
  /** Formats that read every readable value, in the offered order. */
  fitting: DateFormatId[];
  /** The format to select for the user, if the choice is safe. */
  picked: DateFormatId | undefined;
  /** Both a day-first and a month-first format fit: every day is 12 or less. */
  dayMonthAmbiguous: boolean;
}

/**
 * Detects the date format of a column's values.
 * - `single` (one format per file): picks only when exactly one format reads every value.
 * - `ordered` (formats tried in turn): also picks the first when several fit but all read
 *   every value the same way, since then the order doesn't matter.
 * When several fit and read some value differently, the user picks.
 */
export const fitDateFormat = (
  values: readonly string[],
  formats: readonly DateFormatId[],
  timezone: Timezone,
  mode: 'single' | 'ordered',
): DateFit => {
  const fitting = formatsThatRead(values, formats, timezone);
  const safe = fitting.length === 1 || (mode === 'ordered' && fitting.length > 1 && agree(readable(values, formats, timezone), fitting, timezone));
  return {
    fitting,
    picked: safe ? fitting[0] : undefined,
    dayMonthAmbiguous: DAY_MONTH_PAIRS.some(([a, b]) => fitting.includes(a) && fitting.includes(b)),
  };
};
