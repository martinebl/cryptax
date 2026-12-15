<script lang="ts">
  import type { CustomImporterConfig, DateFormatId } from '$lib/types';
  import { DATE_FORMAT_IDS } from '$lib/types';
  import type { ConfigIssue, SectionState } from '$lib/importers/custom';
  import EditorSection from '$lib/components/importers/editor/EditorSection.svelte';
  import Segmented from '$lib/components/importers/editor/Segmented.svelte';
  import Badge from '$lib/components/common/Badge.svelte';
  import Callout from '$lib/components/common/Callout.svelte';
  import { SECTION_IDS } from '$lib/components/importers/labels';
  import { FIELD_DESC, FIELD_TITLE, INSET_PANEL, LABEL, MONO_VALUE } from '$lib/components/common/styles';

  interface Props {
    draft: CustomImporterConfig;
    badge: SectionState;
    issues: ConfigIssue[];
    hasSample: boolean;
    /** The first sample value of the Date column; undefined without a sample or when the sample lacks the column. */
    firstDate: string | undefined;
    /** Formats that read the sample's dates. */
    fittingFormats: DateFormatId[];
    /** The format the editor picked for the user, until they change the formats themselves. */
    autoPicked: DateFormatId | undefined;
  }

  let { draft = $bindable(), badge, issues, hasSample, firstDate, fittingFormats, autoPicked = $bindable() }: Props = $props();

  const dateColumn = $derived(draft.columns.date.trim());
  /** The sample has dates a format could read, but no selected format reads them all. */
  const unpicked = $derived(fittingFormats.length > 0 && !draft.dateFormats.some((f) => fittingFormats.includes(f)));
  const pickedShown = $derived(autoPicked !== undefined && dateColumn !== '' && draft.dateFormats.includes(autoPicked));
  const dayOrMonth = $derived(fittingFormats.includes('DD/MM/YYYY HH:mm') && fittingFormats.includes('MM/DD/YYYY HH:mm'));

  const toggleDateFormat = (format: DateFormatId) => {
    autoPicked = undefined;
    draft.dateFormats = draft.dateFormats.includes(format)
      ? draft.dateFormats.filter((f) => f !== format)
      : [...draft.dateFormats, format];
  };
</script>

<EditorSection section="dates" number={3} title="Dates" badge={badge} {issues}>
  {#snippet intro()}How to read the column you gave the role Date.{/snippet}

  <div class="mb-4 {INSET_PANEL} text-sm text-text">
    {#if dateColumn}
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span>Date column <span class={MONO_VALUE}>{dateColumn}</span></span>
        {#if firstDate}
          <span>First value <span class={MONO_VALUE}>{firstDate}</span></span>
        {:else if !hasSample}
          <span>Load a sample to see its values.</span>
        {/if}
      </div>
    {:else}
      Give one column the role Date in <a href="#{SECTION_IDS.columns}" class="font-semibold text-accent">Columns</a> to see its values here.
    {/if}
  </div>

  <fieldset class="mb-5">
    <legend class={FIELD_TITLE}>Date formats</legend>
    <p class="mb-2 {FIELD_DESC}">
      Tried in the order you pick them (the number on each).{hasSample && dateColumn ? ' “Reads your dates” marks a format that reads every date in your sample.' : ''}
    </p>
    {#if pickedShown}
      <Callout tone="success" icon="✓" role="status" class="mb-2.5">
        Picked for you: <span class={MONO_VALUE}>{autoPicked}</span> reads every date in
        <span class={MONO_VALUE}>{dateColumn}</span>. Add more formats only if some exports write dates differently.
      </Callout>
    {/if}
    <div class="flex flex-wrap gap-1.5">
      {#each DATE_FORMAT_IDS as format (format)}
        {@const position = draft.dateFormats.indexOf(format)}
        {@const fits = fittingFormats.includes(format)}
        <button
          type="button"
          aria-pressed={position >= 0}
          class="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors
            {position >= 0 ? 'border-accent bg-accent-bg text-text-heading' : 'border-border bg-surface text-text hover:border-accent'}
            {fits ? 'ring-2 ring-success' : ''}"
          onclick={() => toggleDateFormat(format)}
        >
          {#if position >= 0}<span class="font-bold text-accent">{position + 1}</span>{/if}
          <span class="font-mono">{format}</span>
          {#if fits}<Badge color="success">✓ Reads your dates</Badge>{/if}
        </button>
      {/each}
    </div>
    {#if unpicked}
      <Callout tone="warning" icon="⚠" class="mt-2">
        {#if fittingFormats.length > 1}
          More than one format reads every date in <span class={MONO_VALUE}>{dateColumn}</span>:
          {#each fittingFormats as f, i (f)}{i > 0 ? (i === fittingFormats.length - 1 ? ' and ' : ', ') : ''}<span class={MONO_VALUE}>{f}</span>{/each}.
          Choose the one your exchange uses{dayOrMonth ? ': 07/03 is 7 March day-first, 3 July month-first.' : '.'}
        {:else}
          Pick <span class={MONO_VALUE}>{fittingFormats[0]}</span> so the dates in your sample can be read.
        {/if}
      </Callout>
    {/if}
  </fieldset>

  <div>
    <span class={LABEL}>Dates without a time zone are in</span>
    <Segmented
      label="Time zone"
      options={[{ value: 'utc', label: 'UTC' }, { value: 'local', label: 'My local time' }]}
      value={draft.timezone}
      onchange={(v) => { draft.timezone = v; }}
    />
  </div>
</EditorSection>
