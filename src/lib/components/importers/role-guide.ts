import type { CustomImporterConfig } from '$lib/types';
import type { ColumnRole } from '$lib/importers/custom';
import { COLUMN_ROLES, ROLE_LABELS, columnForRole, coreRoles } from '$lib/importers/custom';
import type { RoleGuideEntry } from '$lib/components/csv-editor/columns';

/** What each importer role means, with an example used when the user's own file has none. */
const GUIDE: Record<ColumnRole, { text: string; example: string }> = {
  date: { text: 'When the transaction happened. How to read it is set in step 3, Dates.', example: '2025-01-04 10:12:33' },
  asset: { text: 'The coin or token the row is about, as its ticker.', example: 'BTC' },
  amount: {
    text: 'How many units of the asset moved, counted in the asset itself, not in money. A negative amount is fine when describing a transfer.',
    example: '0.0152 (BTC)',
  },
  type: {
    text: 'The exchange’s own word for what happened, like Buy, Deposit or Staking reward. The rules in step 4 turn these words into Kryptally’s transaction types.',
    example: 'Buy',
  },
  total: {
    text: 'What the whole row was worth in money: the amount times the price. This is the value used for tax. Its currency is set in step 5.',
    example: '930.86 (EUR)',
  },
  price: {
    text: 'The price of one unit of the asset, in money. Only used when there’s no Total value: Kryptally then works the value out as Amount × Unit price.',
    example: '61240.50 (EUR per BTC)',
  },
  fee: { text: 'What the exchange charged for this row, as a number. The fee currency is set in step 5, or as a later column.', example: '4.65 (EUR)' },
  quoteCurrency: { text: 'A column that only holds the currency code that Total value and Unit price are in.', example: 'EUR' },
  feeCurrency: { text: 'A column that only holds the currency code of the fee.', example: 'EUR' },
  txId: { text: 'The exchange’s own reference for the row. Kept with the transaction so you can find it at the exchange later.', example: 'BV-88213' },
  notes: { text: 'Any free text you want kept on the transaction.', example: 'To cold wallet' },
};

/** The importer's "What each role means", for the shared role guide. */
export const importerRoleGuide = (draft: CustomImporterConfig): RoleGuideEntry[] => {
  const core = new Set(coreRoles(draft));
  return [
    ...COLUMN_ROLES.map((role) => ({
      label: ROLE_LABELS[role],
      required: core.has(role),
      ...GUIDE[role],
      column: columnForRole(draft, role),
    })),
    {
      label: 'Not used',
      required: false,
      text: 'Kryptally doesn’t read the column. You can still tick In every file to use it for recognising the format.',
    },
  ];
};
