<script lang="ts">
  import type { DecimalSeparator } from '$lib/csv';
  import { DAY_DATE_FORMATS, columnValues } from '$lib/csv';
  import type { SectionState } from '$lib/csv-editor';
  import type { PriceFile, PriceFileDraft } from '$lib/prices/price-file';
  import { decimalDetection } from '$lib/prices/price-file';
  import type { PriceIssue } from '$lib/prices/price-file-issues';
  import { priceDateFit } from '$lib/prices/price-file-issues';
  import EditorSection from '$lib/components/csv-editor/EditorSection.svelte';
  import DateFormatPicker from '$lib/components/csv-editor/DateFormatPicker.svelte';
  import Segmented from '$lib/components/common/Segmented.svelte';
  import { PRICE_SECTION_IDS } from '$lib/components/prices/labels';
  import { FIELD_DESC, FIELD_TITLE, LABEL, MONO_VALUE } from '$lib/components/common/styles';

  interface Props {
    draft: PriceFileDraft;
    file: PriceFile;
    badge: SectionState;
    issues: PriceIssue[];
  }

  let { draft = $bindable(), file, badge, issues }: Props = $props();

  const SEPARATORS = [
    { value: '.', label: '1,234.56' },
    { value: ',', label: '1.234,56' },
  ] as const;
  const SEPARATOR_WORD: Record<DecimalSeparator, string> = { '.': 'point', ',': 'comma' };
  const DELIMITER_WORD = { ',': 'Comma', ';': 'Semicolon', '\t': 'Tab' } as const;

  const fit = $derived(priceDateFit(draft, file));
  const dateColumn = $derived(draft.columns.date);
  /** What the separator was detected from, shown while it is the one chosen. */
  const detected = $derived(decimalDetection(draft, file));
</script>

<EditorSection id={PRICE_SECTION_IDS.format} number={3} title="Dates & numbers" {badge} {issues} onfix={(fix) => { draft = fix.apply(draft); }}>
  <fieldset class="mb-5">
    <legend class="mb-2 {FIELD_TITLE}">Date format</legend>
    <DateFormatPicker
      formats={DAY_DATE_FORMATS}
      selected={draft.dateFormat ? [draft.dateFormat] : []}
      mode="single"
      {fit}
      column={dateColumn}
      hasValues={!!dateColumn && columnValues(file.table, dateColumn).some((v) => v !== '')}
      autoPicked={draft.autoPicked}
      onpick={(format) => { draft.dateFormat = format; draft.autoPicked = undefined; }}
    />
  </fieldset>

  <div class="flex flex-wrap gap-x-8 gap-y-4">
    <div>
      <span class={LABEL}>Decimal separator</span>
      <Segmented label="Decimal separator" options={SEPARATORS} value={draft.decimalSeparator} onchange={(v) => { draft.decimalSeparator = v; }} />
      {#if detected?.example && detected.separator === draft.decimalSeparator}
        <p class="mt-1.5 {FIELD_DESC}">Detected: values like <span class={MONO_VALUE}>{detected.example}</span> use a decimal {SEPARATOR_WORD[detected.separator]}.</p>
      {/if}
    </div>
    <div>
      <span class={LABEL}>Separator</span>
      <p class="text-sm text-text-heading">{DELIMITER_WORD[draft.delimiter]} <span class="text-text-muted">· detected</span></p>
    </div>
  </div>
</EditorSection>
