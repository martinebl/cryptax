<script lang="ts">
  import type { PriceFileDraft, PriceRow } from '$lib/prices/price-file';
  import type { PreviewSummary } from '$lib/prices/price-file-summary';
  import { DATE_FORMAT_LABELS } from '$lib/csv';
  import PreviewTable from '$lib/components/csv-editor/PreviewTable.svelte';
  import type { PreviewLine } from '$lib/components/csv-editor/preview';
  import { PREVIEW_CELL as CELL } from '$lib/components/csv-editor/preview';
  import { formatDay, formatPrice } from '$lib/text';

  interface Props {
    /** The rows to show (the first few). */
    rows: PriceRow[];
    draft: PriceFileDraft | undefined;
    summary: PreviewSummary | undefined;
  }

  const { rows, draft, summary }: Props = $props();

  type Line = PriceRow & PreviewLine;
  const lines = $derived(
    rows.map((r): Line => ({
      ...r,
      tone: r.problem === 'date' || r.problem === 'price' ? 'danger' : r.problem === 'no-price' ? 'warning' : undefined,
    })),
  );

  const dateCell = (r: PriceRow): string =>
    !draft?.columns.date ? '—' : r.day ? formatDay(r.day) : draft.dateFormat ? 'can’t read' : r.dateRaw || '—';
  const priceCell = (r: PriceRow): string =>
    !draft?.columns.price || !r.price ? '—' : `${formatPrice(r.price)} ${r.currency ?? '?'}`;
</script>

<PreviewTable
  rows={lines}
  {summary}
  placeholder={draft ? undefined : 'Choose a file to see how its first rows are read.'}
  ready={!!draft?.columns.date && !!draft.columns.price}
  label="First rows as read"
  columns={4}
  footer="Showing the first {rows.length} rows. Dates are shown spelled out, so a mixed-up day and month is easy to spot."
>
  {#snippet headers()}
    <th scope="col" class="{CELL} pl-4 font-semibold">Line</th>
    <th scope="col" class="{CELL} font-semibold">Date</th>
    <th scope="col" class="{CELL} font-semibold">Asset</th>
    <th scope="col" class="{CELL} pr-4 text-right font-semibold">Price</th>
  {/snippet}
  {#snippet cells(row)}
    <td class="{CELL} pl-4 text-text-muted">{row.line}</td>
    <td class="{CELL} {row.problem === 'date' ? 'text-danger' : 'text-text'}">{dateCell(row)}</td>
    <td class="{CELL} text-text-heading">{row.asset ?? '?'}</td>
    <td class="{CELL} pr-4 text-right {row.price ? 'text-text-heading' : 'text-text-faint'}">{priceCell(row)}</td>
  {/snippet}
  {#snippet note(row)}
    {#if row.problem === 'date' && draft?.dateFormat}
      Can’t read the date “{row.dateRaw}” as {DATE_FORMAT_LABELS[draft.dateFormat]}.
    {:else if row.problem === 'price'}
      Can’t read the price “{row.priceRaw}”, so the row will be skipped.
    {:else if row.problem === 'no-price'}
      No price in this row, so it will be skipped.
    {/if}
  {/snippet}
</PreviewTable>
