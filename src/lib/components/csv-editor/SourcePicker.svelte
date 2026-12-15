<script lang="ts">
  import type { ValueSource, ValueSourceMode } from '$lib/types';
  import { sourceForMode } from '$lib/csv-editor';
  import Segmented from '$lib/components/common/Segmented.svelte';
  import ColumnRef from '$lib/components/csv-editor/ColumnRef.svelte';
  import { MONO_INPUT, MONO_VALUE } from '$lib/components/common/styles';

  interface Props {
    /** What the value is ("Asset", "Currency"). */
    label: string;
    source: ValueSource;
    /** The modes offered, with their labels. */
    modes: readonly { value: ValueSourceMode; label: string }[];
    /** With mode `filename`: what the file name gives, and the file's name. */
    fromFileName?: { value: string | undefined; file: string };
    /** With mode `column`: the column with the matching role. */
    column?: string;
    /** Where the Columns section is, for the column's "change" link. */
    columnsHref: string;
    placeholder: string;
    /** Show what is missing in red (after a save attempt). */
    strict: boolean;
    onchange: (source: ValueSource) => void;
  }

  const { label, source, modes, fromFileName, column, columnsHref, placeholder, strict, onchange }: Props = $props();

  const MISSING = $derived(strict ? 'font-mono text-xs font-medium text-danger' : 'font-mono text-xs font-medium text-text-muted');
</script>

<!-- Where one value comes from: the file's name, a column, or the same for every row. -->
<div class="flex flex-wrap items-center gap-x-3.5 gap-y-2 border-t border-border-soft py-2.5 first:border-t-0">
  <span class="w-20 text-sm font-semibold text-text-heading">{label}</span>
  <Segmented {label} options={modes} value={source.mode} onchange={(mode) => onchange(sourceForMode(mode, source))} />
  <span class="min-w-44 flex-1 text-sm text-text">
    {#if source.mode === 'filename' && fromFileName}
      {#if fromFileName.value}
        <span class={MONO_VALUE}>{fromFileName.value}</span> <span class="text-xs">from “{fromFileName.file}”</span>
      {:else}
        <span class={MISSING}>not found</span>
      {/if}
    {:else if source.mode === 'column'}
      <ColumnRef column={column ?? ''} href={columnsHref} />
    {:else if source.mode === 'fixed'}
      <input
        class="{MONO_INPUT} w-28 uppercase"
        aria-label="{label} for every row"
        maxlength="10"
        {placeholder}
        value={source.value}
        oninput={(e) => onchange({ mode: 'fixed', value: e.currentTarget.value.toUpperCase() })}
      />
    {/if}
  </span>
</div>
