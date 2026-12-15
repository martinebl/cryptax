<script lang="ts">
  import type { CustomImporterConfig, DateFormatId } from '$lib/types';
  import type { ConfigIssue, SectionState } from '$lib/importers/custom';
  import type { DateFit } from '$lib/csv';
  import { IMPORTER_DATE_FORMATS } from '$lib/csv';
  import EditorSection from '$lib/components/csv-editor/EditorSection.svelte';
  import DateFormatPicker from '$lib/components/csv-editor/DateFormatPicker.svelte';
  import Segmented from '$lib/components/common/Segmented.svelte';
  import { SECTION_IDS } from '$lib/components/importers/labels';
  import { FIELD_DESC, FIELD_TITLE, INSET_PANEL, LABEL, MONO_VALUE } from '$lib/components/common/styles';

  interface Props {
    draft: CustomImporterConfig;
    badge: SectionState;
    issues: ConfigIssue[];
    hasSample: boolean;
    /** The first sample value of the Date column; undefined without a sample or when the sample lacks the column. */
    firstDate: string | undefined;
    /** How the formats fit the sample's dates; undefined without a sample. */
    fit: DateFit | undefined;
    /** The format the editor picked for the user, until they change the formats themselves. */
    autoPicked: DateFormatId | undefined;
  }

  let { draft = $bindable(), badge, issues, hasSample, firstDate, fit, autoPicked = $bindable() }: Props = $props();

  const NO_FIT: DateFit = { fitting: [], picked: undefined, dayMonthAmbiguous: false };

  const dateColumn = $derived(draft.columns.date.trim());

  const toggleDateFormat = (format: DateFormatId) => {
    autoPicked = undefined;
    draft.dateFormats = draft.dateFormats.includes(format)
      ? draft.dateFormats.filter((f) => f !== format)
      : [...draft.dateFormats, format];
  };
</script>

<EditorSection id={SECTION_IDS.dates} number={3} title="Dates" badge={badge} {issues}>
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
      Tried in the order you pick them (the number on each).{hasSample && dateColumn ? ' “Reads every date” marks a format that reads every date in your sample.' : ''}
    </p>
    <DateFormatPicker
      formats={IMPORTER_DATE_FORMATS}
      selected={draft.dateFormats}
      mode="ordered"
      fit={fit ?? NO_FIT}
      column={dateColumn || undefined}
      hasValues={hasSample && firstDate !== undefined}
      {autoPicked}
      onpick={toggleDateFormat}
    />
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
