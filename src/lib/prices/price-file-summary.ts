import type { PriceBatch, PriceSet } from '$lib/types';
import { formatDay, formatDayRange, plural } from '$lib/text';
import { dayRange } from '$lib/prices/days';
import { previewMerge } from '$lib/prices/price-sets';
import type { NeededDay } from '$lib/prices/still-needed';
import { filledBy } from '$lib/prices/still-needed';
import type { PriceFileDraft, PriceRow } from '$lib/prices/price-file';
import { pricedRows } from '$lib/prices/price-file';
import type { PriceIssue } from '$lib/prices/price-file-issues';
import { rowsReadable } from '$lib/prices/price-file-issues';


const listWords = (words: readonly string[]): string =>
  words.length <= 1 ? (words[0] ?? '') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;

export interface PreviewSummary {
  text: string;
  tone: 'success' | 'danger' | 'neutral';
}

/** The line above the preview: what the file gives, or what stops it being read. */
export const previewSummary = (draft: PriceFileDraft, rows: readonly PriceRow[], issues: readonly PriceIssue[]): PreviewSummary => {
  if (!draft.columns.date || !draft.columns.price) return { text: 'Pick the date and price columns', tone: 'neutral' };
  if (!draft.dateFormat && rowsReadable(issues)) return { text: 'Pick the date format', tone: 'neutral' };
  if (!rowsReadable(issues)) return { text: 'Some rows can’t be read', tone: 'danger' };
  const priced = pricedRows(rows);
  const range = dayRange(priced.map((r) => r.day!));
  if (!range) return { text: 'No prices in this file', tone: 'neutral' };
  const assets = new Set(priced.map((r) => r.asset));
  const span = formatDayRange(range.from, range.to);
  return { text: `${plural(priced.length, 'price', 'prices')} · ${assets.size > 1 ? `${assets.size} assets · ` : ''}${span}`, tone: 'success' };
};

export interface ImpactLine {
  /** `ok` for good news, such as needed prices being filled. */
  tone: 'ok' | 'info';
  text: string;
}

const addsLine = (batches: readonly PriceBatch[]): ImpactLine => {
  if (batches.length === 1) {
    const [b] = batches;
    return { tone: 'info', text: `Adds ${plural(b.prices.size, 'day', 'days')} of ${b.asset} prices in ${b.currency}.` };
  }
  const total = batches.reduce((n, b) => n + b.prices.size, 0);
  const assets = [...new Set(batches.map((b) => b.asset))];
  const perAsset = assets.map((a) => `${a} (${plural(batches.filter((b) => b.asset === a).reduce((n, b) => n + b.prices.size, 0), 'day', 'days')})`);
  const currencies = [...new Set(batches.map((b) => b.currency))];
  return {
    tone: 'info',
    text: `Adds ${plural(total, 'price', 'prices')} for ${plural(assets.length, 'asset', 'assets')}: ${listWords(perAsset)}, in ${listWords(currencies)}.`,
  };
};

/** How one batch joins the user's price data: merged, replacing days, or a set of its own. */
const mergeLine = (sets: readonly PriceSet[], batch: PriceBatch): ImpactLine | undefined => {
  const p = previewMerge(sets, batch);
  if (!p) return undefined;
  const name = `${batch.asset} in ${batch.currency}`;
  const covers = `${name} will cover ${formatDayRange(p.combined.from, p.combined.to)}`;
  if (p.existing) {
    const from = p.existing.files.length > 0 ? listWords(p.existing.files) : `your ${name} prices`;
    return p.replaced > 0
      ? { tone: 'info', text: `Merges with ${from}. ${plural(p.replaced, 'day', 'days')} already there ${p.replaced === 1 ? 'is' : 'are'} replaced by this file. ${covers}.` }
      : { tone: 'info', text: `Merges with ${from}. ${covers}, with no overlap.` };
  }
  if (p.otherCurrencies.length > 0) {
    const others = p.otherCurrencies.map((s) => `${s.currency}${s.files.length > 0 ? `, ${listWords(s.files)}` : ''}`);
    return { tone: 'info', text: `Your ${batch.asset} prices in ${listWords(others)} are kept. Prices in ${batch.currency} are a separate set.` };
  }
  return undefined;
};

/** Whether the file fills prices that imported transactions still need. */
const fillsLine = (batches: readonly PriceBatch[], needed: readonly NeededDay[]): ImpactLine | undefined => {
  const assets = new Set(batches.map((b) => b.asset));
  const relevant = needed.filter((d) => assets.has(d.asset));
  if (relevant.length === 0) return undefined;
  const filled = filledBy(relevant, batches);
  const what = assets.size === 1 ? `${[...assets][0]} ` : '';
  if (filled.length === relevant.length) {
    return { tone: 'ok', text: relevant.length === 1 ? `Fills the ${what}price that is still needed.` : `Fills all ${relevant.length} ${what}prices that are still needed.` };
  }
  if (filled.length === 0) {
    return { tone: 'info', text: `Doesn’t fill any of the ${plural(relevant.length, `${what}price`, `${what}prices`)} still needed: they are for other days.` };
  }
  const open = relevant.filter((d) => !filled.includes(d));
  const first = open[0];
  const stays = open.length === 1 ? `1 ${first.asset} day stays open (${formatDay(first.day)}, no price in the file).` : `${open.length} days stay open.`;
  return { tone: 'ok', text: `Fills ${filled.length} of the ${relevant.length} ${what}prices still needed. ${stays}` };
};

/** "What this adds": the prices, how they join what is there, and which needed prices they fill. */
export const impactLines = (sets: readonly PriceSet[], batches: readonly PriceBatch[], needed: readonly NeededDay[]): ImpactLine[] =>
  batches.length === 0
    ? []
    : [addsLine(batches), ...batches.map((b) => mergeLine(sets, b)), fillsLine(batches, needed)].filter((l) => l !== undefined);

/** The banner after adding: "Added 366 BTC prices in EUR and priced 11 transactions that had no value." */
export const addedMessage = (batches: readonly PriceBatch[], priced: number): string => {
  const total = batches.reduce((n, b) => n + b.prices.size, 0);
  const assets = [...new Set(batches.map((b) => b.asset))];
  const currencies = [...new Set(batches.map((b) => b.currency))];
  const added =
    assets.length === 1
      ? `Added ${total} ${assets[0]} ${total === 1 ? 'price' : 'prices'} in ${listWords(currencies)}`
      : `Added ${plural(total, 'price', 'prices')} for ${listWords(assets)}`;
  return priced > 0 ? `${added} and priced ${plural(priced, 'transaction', 'transactions')} that had no value.` : `${added}.`;
};
