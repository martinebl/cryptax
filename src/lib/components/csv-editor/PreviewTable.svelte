<script lang="ts" generics="T extends PreviewLine">
  import type { Snippet } from 'svelte';
  import type { PreviewLine } from '$lib/components/csv-editor/preview';
  import { BODY, CARD, FIELD_TITLE } from '$lib/components/common/styles';

  interface Props {
    /** The rows to show (the first few). */
    rows: T[];
    /** The headline beside "Preview", and its tone. */
    summary: { text: string; tone: 'success' | 'danger' | 'neutral' } | undefined;
    /** Shown instead of the table, when there is no file yet. */
    placeholder: string | undefined;
    /** Whether the rows can be shown yet (the columns they need are chosen). */
    ready: boolean;
    /** The table's accessible name. */
    label: string;
    columns: number;
    headers: Snippet;
    cells: Snippet<[T]>;
    /** The reason under a failing or skipped row. */
    note: Snippet<[T]>;
    footer: string;
    /** Extra classes for the table, such as a minimum width. */
    tableClass?: string;
  }

  const { rows, summary, placeholder, ready, label, columns, headers, cells, note, footer, tableClass = '' }: Props = $props();

  const SUMMARY_TONE = { success: 'font-semibold text-success', danger: 'font-semibold text-danger', neutral: 'text-text' };
  const ROW_TONE = { danger: 'bg-danger-bg', warning: 'bg-warning-bg', muted: 'opacity-60' };
  const NOTE_TONE = { danger: 'text-danger', warning: 'text-warning' };
</script>

<!--
  The first rows of the file as the editor reads them. A row that fails stays in place,
  tinted, with its reason underneath.
-->
<div class="{CARD} overflow-hidden">
  <div class="flex flex-wrap items-baseline justify-between gap-x-2.5 gap-y-1 border-b border-border px-4 py-3">
    <h3 class={FIELD_TITLE}>Preview</h3>
    {#if summary}<span class="text-xs {SUMMARY_TONE[summary.tone]}">{summary.text}</span>{/if}
  </div>

  {#if placeholder}
    <p class="px-4 py-5 {BODY}">{placeholder}</p>
  {:else if ready}
    <div class="overflow-x-auto">
      <table class="w-full text-left font-mono text-xs {tableClass}" aria-label={label}>
        <thead class="text-text-muted uppercase">
          <tr>{@render headers()}</tr>
        </thead>
        <tbody>
          {#each rows as row (row.line)}
            <tr class="border-t border-border-soft {row.tone ? ROW_TONE[row.tone] : ''}">
              {@render cells(row)}
            </tr>
            {#if row.tone === 'danger' || row.tone === 'warning'}
              <tr class={ROW_TONE[row.tone]}>
                <td colspan={columns} class="px-4 pb-2 font-sans text-xs leading-relaxed {NOTE_TONE[row.tone]}">{@render note(row)}</td>
              </tr>
            {/if}
          {/each}
        </tbody>
      </table>
    </div>
    <p class="border-t border-border-soft px-4 py-2.5 text-xs text-text">{footer}</p>
  {/if}
</div>
