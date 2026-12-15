import type { PriceSection } from '$lib/prices/price-file-issues';
import type { RoleGuideEntry } from '$lib/components/csv-editor/columns';
import type { PriceFileDraft } from '$lib/prices/price-file';

/** The editor sections' anchors, linked from the status panel. */
export const PRICE_SECTION_IDS: Record<PriceSection, string> = { what: 'price-what', columns: 'price-columns', format: 'price-format' };

export const PRICE_SECTION_LABELS: Record<PriceSection, string> = { what: 'Asset & currency', columns: 'Columns', format: 'Dates & numbers' };

/** "What each role means", with the user's own first value once a column has the role. */
export const priceRoleGuide = (draft: PriceFileDraft): RoleGuideEntry[] => [
  { label: 'Date', required: true, text: 'The day the price is for. One row per day; a time of day, if any, is ignored.', example: '2024-01-01', column: draft.columns.date },
  {
    label: 'Price',
    required: true,
    text: 'The asset’s price on that day, in the currency from step 1. Use the closing price: in exports with Open, High, Low and Close, that’s Close. For crypto, Adj Close is the same as Close.',
    example: '39890.55',
    column: draft.columns.price,
  },
  {
    label: 'Asset',
    required: false,
    text: 'Only needed when one file has prices for several assets: the column with the ticker on each row. Otherwise choose the asset in step 1.',
    example: 'BTC',
    column: draft.columns.asset,
  },
  {
    label: 'Currency',
    required: false,
    text: 'Only needed when the currency changes from row to row: the column with the currency code. Otherwise choose it in step 1.',
    example: 'EUR',
    column: draft.columns.currency,
  },
  { label: 'Ignored', required: false, text: 'Kryptally doesn’t read the column. Open, High, Low and Volume are usually left like this.' },
];
