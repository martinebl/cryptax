<script lang="ts">
  import type { CustomImporterConfig } from '$lib/types';
  import type { ColumnRole } from '$lib/importers/custom';
  import { COLUMN_ROLES, ROLE_LABELS, columnForRole, coreRoles } from '$lib/importers/custom';
  import { BODY, FIELD_DESC, FIELD_TITLE, MONO_VALUE } from '$lib/components/common/styles';

  interface Props {
    draft: CustomImporterConfig;
    /** Open when first shown (on new importers). */
    open: boolean;
    /** A column's first value in the sample, or undefined when there is none to show. */
    firstValue: (column: string) => string | undefined;
  }

  const { draft, open, firstValue }: Props = $props();

  /** What each role means, with an example used when the user's own file has none. */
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

  /** A term beside its definition; stacked on narrow screens. */
  const ROW = 'grid grid-cols-1 gap-x-3.5 gap-y-1 border-t border-border py-2.5 sm:grid-cols-[--spacing(30)_minmax(0,1fr)]';

  const core = $derived(new Set(coreRoles(draft)));

  const entries = $derived(
    COLUMN_ROLES.map((role) => {
      const column = columnForRole(draft, role);
      const own = column === undefined ? undefined : firstValue(column);
      return {
        role,
        required: core.has(role),
        exampleLabel: own === undefined ? 'Example:' : `In your file (${column}):`,
        example: own ?? GUIDE[role].example,
      };
    }),
  );
</script>

<details class="group mb-3.5 rounded-lg border border-border bg-bg-card" {open}>
  <summary class="flex cursor-pointer list-none items-center gap-2 px-3.5 py-2.5 {FIELD_TITLE} [&::-webkit-details-marker]:hidden">
    <span aria-hidden="true" class="inline-flex size-4.5 items-center justify-center rounded-full border-2 border-text text-xs font-bold text-text">?</span>
    <span class="flex-1">What each role means</span>
    <span aria-hidden="true" class="text-xs text-text transition-transform group-open:rotate-180">▼</span>
  </summary>
  <dl class="px-3.5 pb-2">
    {#each entries as e (e.role)}
      <div class={ROW}>
        <dt class={FIELD_TITLE}>
          {ROLE_LABELS[e.role]}
          {#if e.required}<span class="block {FIELD_DESC}">Always needed</span>{/if}
        </dt>
        <dd class={BODY}>
          {GUIDE[e.role].text}
          <span class="mt-1 block {FIELD_DESC}">
            {e.exampleLabel} <span class={MONO_VALUE}>{e.example}</span>
          </span>
        </dd>
      </div>
    {/each}
    <div class={ROW}>
      <dt class={FIELD_TITLE}>Not used</dt>
      <dd class={BODY}>
        Kryptally doesn’t read the column. You can still tick In every file to use it for recognising the format.
      </dd>
    </div>
  </dl>
</details>
