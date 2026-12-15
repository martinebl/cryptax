<script lang="ts">
  import type { DateFormatId } from '$lib/types';
  import type { DateFit } from '$lib/csv';
  import { DATE_FORMAT_LABELS, isDayFirst } from '$lib/csv';
  import Callout from '$lib/components/common/Callout.svelte';
  import Badge from '$lib/components/common/Badge.svelte';
  import { MONO_VALUE } from '$lib/components/common/styles';

  interface Props {
    /** The formats this page offers, in order. */
    formats: readonly DateFormatId[];
    /** Chosen formats; in ordered mode they are tried in turn and numbered. */
    selected: readonly DateFormatId[];
    mode: 'single' | 'ordered';
    /** How the formats fit the date column's values. */
    fit: DateFit;
    /** The date column, once a column has that role. */
    column: string | undefined;
    /** Whether the date column has any values to check. */
    hasValues: boolean;
    /** The format picked for the user, noted until they choose themselves. */
    autoPicked: DateFormatId | undefined;
    onpick: (format: DateFormatId) => void;
  }

  const { formats, selected, mode, fit, column, hasValues, autoPicked, onpick }: Props = $props();

  const label = (f: DateFormatId) => DATE_FORMAT_LABELS[f];
  const pickedShown = $derived(autoPicked !== undefined && column !== undefined && selected.includes(autoPicked));
  const only = $derived(fit.fitting.length === 1 ? fit.fitting[0] : undefined);

  const help = $derived(
    column === undefined ? 'Choose the date column first.'
    : !hasValues ? ''
    : only ? `Only ${label(only)} reads every date.`
    : fit.fitting.length > 1 ? 'Several formats read these dates, so pick the one the file uses. Check a date in the preview against the file.'
    : 'None of the formats reads these dates.',
  );
</script>

<!-- Date format chips: a green ring and label on each format that reads every date in the file. -->
{#if pickedShown && autoPicked}
  <Callout tone="success" icon="✓" role="status" class="mb-2.5">
    {#if mode === 'single'}
      Picked for you: <span class={MONO_VALUE}>{label(autoPicked)}</span> is the only date format that reads every value in
      <span class={MONO_VALUE}>{column}</span>{isDayFirst(autoPicked) ? ', since some days are above 12.' : '.'}
    {:else}
      Picked for you: <span class={MONO_VALUE}>{label(autoPicked)}</span> reads every date in
      <span class={MONO_VALUE}>{column}</span>. Add more formats only if some exports write dates differently.
    {/if}
  </Callout>
{:else if help}
  <p class="mb-2 text-xs leading-relaxed text-text">{help}</p>
{/if}
<div class="flex flex-wrap gap-1.5">
  {#each formats as format (format)}
    {@const position = selected.indexOf(format)}
    {@const fits = fit.fitting.includes(format)}
    <button
      type="button"
      aria-pressed={position >= 0}
      class="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors
        {position >= 0 ? 'border-accent bg-accent-bg font-semibold text-text-heading' : 'border-border bg-surface text-text hover:border-accent'}
        {fits ? 'ring-2 ring-success' : ''}"
      onclick={() => onpick(format)}
    >
      {#if mode === 'ordered' && position >= 0}<span class="font-bold text-accent">{position + 1}</span>{/if}
      <span class="font-mono">{label(format)}</span>
      {#if fits}<Badge color="success">✓ Reads every date</Badge>{/if}
    </button>
  {/each}
</div>
