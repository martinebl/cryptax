<script lang="ts">
  import type { CustomImporterConfig } from '$lib/types';
  import { columnForRole } from '$lib/importers/custom';
  import { INSET_PANEL, MONO_VALUE, PANEL_TITLE } from '$lib/components/common/styles';

  interface Props {
    draft: CustomImporterConfig;
    /** A column's first sample value, or undefined when there is none to show. */
    firstValue: (column: string) => string | undefined;
  }

  const { draft, firstValue }: Props = $props();

  /** Placeholders used until the sample has real values to show. */
  const EXAMPLE_VALUE = '930.86';
  const EXAMPLE_CODE = 'EUR';

  const valueColumn = $derived(columnForRole(draft, 'total') ?? columnForRole(draft, 'price'));
  const codeColumn = $derived(columnForRole(draft, 'quoteCurrency'));
  const valueHead = $derived(valueColumn ?? 'Total');
  const codeHead = $derived(codeColumn ?? 'Currency');
  const sampleValue = $derived(valueColumn ? firstValue(valueColumn) : undefined);
  /** The sample's number without any code next to it. */
  const number = $derived(sampleValue?.match(/-?[\d.,]*\d/)?.[0] ?? EXAMPLE_VALUE);
  const code = $derived((codeColumn ? firstValue(codeColumn) : undefined) ?? EXAMPLE_CODE);
  /** The sample's own value when it already holds a code ("930.86 EUR"). */
  const withCode = $derived(sampleValue && /[A-Za-z]/.test(sampleValue) ? sampleValue : `${number} ${EXAMPLE_CODE}`);

  const mode = $derived(draft.quoteCurrency?.mode ?? 'none');

  const cells = $derived(
    mode === 'column' ? [{ head: valueHead, value: number }, { head: codeHead, value: code }]
    : mode === 'embedded' ? [{ head: valueHead, value: withCode }]
    : mode === 'fixed' ? [{ head: valueHead, value: number }]
    : [{ head: valueHead, value: '—' }],
  );

  const help = $derived(
    mode === 'column'
      ? `The number (${valueHead}) and the code (${codeHead}) are in two different columns. Give the column with the code the role Quote currency in Columns.`
      : mode === 'embedded'
        ? `There is no currency column. The code is typed into the same cell as the number, like “${withCode}”, and Kryptally splits them.`
        : mode === 'fixed'
          ? `The file only has numbers, like “${number}” in ${valueHead}, and every row is in the same currency. Enter its code below.`
          : 'The file has no money values. Kryptally looks the values up when you import. Not possible when Total value or Unit price is mapped.',
  );
</script>

<div class="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-2.5 {INSET_PANEL}">
  <div class="flex shrink-0" aria-hidden="true">
    {#each cells as cell, i (i)}
      <span
        class="inline-block min-w-20 border border-border bg-surface px-2.5 py-1
          {cells.length === 1 ? 'rounded-md' : i === 0 ? 'rounded-l-md' : 'rounded-r-md border-l-0'}
          {mode === 'none' ? 'border-dashed' : ''}"
      >
        <span class="mb-0.5 block {PANEL_TITLE}">{cell.head}</span>
        <span class={mode === 'none' ? 'font-mono text-xs text-text-muted' : MONO_VALUE}>{cell.value}</span>
      </span>
    {/each}
  </div>
  <p class="flex-1 basis-60 text-xs leading-relaxed text-text-heading">{help}</p>
</div>
