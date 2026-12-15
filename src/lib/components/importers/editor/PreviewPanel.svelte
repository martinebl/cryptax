<script lang="ts">
  import type BigNumber from 'bignumber.js';
  import type { PreviewRow, PreviewSummary } from '$lib/importers/custom';
  import Badge from '$lib/components/common/Badge.svelte';
  import KindBadge from '$lib/components/importers/editor/KindBadge.svelte';
  import PreviewTable from '$lib/components/csv-editor/PreviewTable.svelte';
  import type { PreviewLine } from '$lib/components/csv-editor/preview';
  import { PREVIEW_CELL as CELL } from '$lib/components/csv-editor/preview';
  import { SECTION_IDS } from '$lib/components/importers/labels';
  import { formatUtcDay, plural } from '$lib/text';

  interface Props {
    /** The rows to show (the first few). */
    rows: PreviewRow[];
    summary: PreviewSummary | undefined;
    hasSample: boolean;
    /** Date, Asset and Amount are mapped. */
    ready: boolean;
    /** The user is creating a fresh importer (changes the empty-state wording). */
    fresh: boolean;
  }

  const { rows, summary, hasSample, ready, fresh }: Props = $props();

  const leg = (asset?: string, amount?: BigNumber) => (asset && amount ? `${amount.toFixed()} ${asset}` : '—');

  type Line = PreviewRow & PreviewLine;
  const lines = $derived(
    rows.map((r): Line => ({
      ...r,
      tone: r.outcome.status === 'no-rule' || r.outcome.status === 'error' ? 'danger' : r.outcome.status === 'ignored' ? 'muted' : undefined,
    })),
  );

  const headline = $derived(
    hasSample && !ready ? { text: 'Map Date, Asset and Amount to see a preview', tone: 'neutral' as const }
    : summary?.firstFailureLine !== undefined ? { text: `Import would stop at line ${summary.firstFailureLine}`, tone: 'danger' as const }
    : summary ? {
        text: `${plural(summary.transactions, 'transaction')} from ${plural(summary.rows, 'row')}${summary.ignored ? ` · ${summary.ignored} ignored` : ''}`,
        tone: 'success' as const,
      }
    : undefined,
  );

  const placeholder = $derived(
    hasSample ? undefined
    : fresh ? 'Load a sample to see how its first rows will be imported. It isn’t stored, so you can use your real export.'
    : 'Samples aren’t stored with the importer. Load a recent export to check your changes against real rows.',
  );
</script>

<PreviewTable
  rows={lines}
  summary={headline}
  {placeholder}
  {ready}
  label="Preview of the first rows"
  columns={7}
  tableClass="min-w-md"
  footer="Showing the first {rows.length} rows. Dates are spelled out, so a mixed-up day and month is easy to spot. “Priced later” values are looked up when you import."
>
  {#snippet headers()}
    <th scope="col" class="{CELL} pl-4 font-semibold">Line</th>
    <th scope="col" class="{CELL} font-semibold">Date</th>
    <th scope="col" class="{CELL} font-semibold">Type</th>
    <th scope="col" class="{CELL} font-semibold">Sent</th>
    <th scope="col" class="{CELL} font-semibold">Received</th>
    <th scope="col" class="{CELL} text-right font-semibold">Fee</th>
    <th scope="col" class="{CELL} pr-4 text-right font-semibold">Value</th>
  {/snippet}
  {#snippet cells(row)}
    {@const o = row.outcome}
    <td class="{CELL} pl-4 text-text-muted">{row.line}</td>
    {#if o.status === 'ok'}
      <td class="{CELL} text-text">{formatUtcDay(o.tx.date)}</td>
      <td class={CELL}><KindBadge kind={o.kind} /></td>
      <td class="{CELL} text-text-heading">{leg(o.tx.fromAsset, o.tx.fromAmount)}</td>
      <td class="{CELL} text-text-heading">{leg(o.tx.toAsset, o.tx.toAmount)}</td>
      <td class="{CELL} text-right text-text">{leg(o.tx.feeAsset, o.tx.feeAmount)}</td>
      {#if o.tx.fiatValue && o.tx.fiatCurrency}
        <td class="{CELL} pr-4 text-right text-text-heading">{o.tx.fiatValue.toFixed()} {o.tx.fiatCurrency}</td>
      {:else}
        <td class="{CELL} pr-4 text-right font-sans text-text-muted italic">priced later</td>
      {/if}
    {:else}
      <td class={CELL}></td>
      <td class={CELL}>
        {#if o.status === 'no-rule'}<KindBadge kind={undefined} />
        {:else if o.status === 'ignored'}<KindBadge kind="ignore" />
        {:else}<Badge variant="outlined" color="danger">Error</Badge>{/if}
      </td>
      <td colspan="4" class={CELL}></td>
    {/if}
  {/snippet}
  {#snippet note(row)}
    {@const o = row.outcome}
    {#if o.status === 'no-rule'}
      No rule matches the type “{o.value}”, so the import would stop here.
      <a href="#{SECTION_IDS.type}" class="font-semibold text-danger">Add a rule</a>
    {:else if o.status === 'error'}
      {o.message}. The import would stop here.
    {/if}
  {/snippet}
</PreviewTable>
