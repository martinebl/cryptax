<script lang="ts">
  import type { CustomImporterConfig } from '$lib/types';
  import type { ConfigIssue, SectionState } from '$lib/importers/custom';
  import { SECTION_IDS } from '$lib/components/importers/labels';
  import EditorSection from '$lib/components/csv-editor/EditorSection.svelte';
  import Segmented from '$lib/components/common/Segmented.svelte';
  import { HINT, INPUT, INPUT_ERROR, LABEL, MONO_INPUT } from '$lib/components/common/styles';

  interface Props {
    draft: CustomImporterConfig;
    badge: SectionState;
    issues: ConfigIssue[];
    /** Show the name field as wrong (taken, or missing once Save was tried). */
    nameError: boolean;
    hasSample: boolean;
  }

  let { draft = $bindable(), badge, issues, nameError, hasSample }: Props = $props();
</script>

<EditorSection id={SECTION_IDS.format} number={1} title="Name & file format" badge={badge} {issues} onfix={(fix) => { draft = fix.apply(draft); }}>
  <div class="mb-5">
    <label for="importer-name" class={LABEL}>Name</label>
    <input
      id="importer-name"
      class="{INPUT} {nameError ? INPUT_ERROR : ''}"
      aria-invalid={nameError}
      bind:value={draft.name}
      placeholder="e.g. My Exchange"
    />
    <p class={HINT}>Shown as the exchange on imported transactions. Renaming later won't relabel past imports.</p>
  </div>

  <div class="mb-5 flex flex-wrap gap-x-6 gap-y-4">
    <div class="min-w-56 flex-1">
      <span class={LABEL}>Separator</span>
      <Segmented
        label="Separator"
        options={[{ value: ',', label: 'Comma ,' }, { value: ';', label: 'Semicolon ;' }, { value: '\t', label: 'Tab' }]}
        value={draft.delimiter}
        onchange={(v) => { draft.delimiter = v; }}
      />
      {#if hasSample}<p class={HINT}>Detected from your sample.</p>{/if}
    </div>
    <div class="min-w-56 flex-1">
      <span class={LABEL}>Decimal separator</span>
      <Segmented
        label="Decimal separator"
        options={[{ value: '.', label: '1,234.56' }, { value: ',', label: '1.234,56' }]}
        value={draft.decimalSeparator}
        onchange={(v) => { draft.decimalSeparator = v; }}
      />
    </div>
  </div>

  <div>
    <span class={LABEL}>Header row</span>
    <div class="flex flex-wrap items-center gap-2.5">
      <Segmented
        label="Header row"
        options={[{ value: 'auto', label: 'Find automatically' }, { value: 'skip', label: 'Skip a fixed number of rows' }]}
        value={draft.header.mode}
        onchange={(v) => { draft.header = v === 'skip' ? { mode: 'skip', rows: 0 } : { mode: 'auto' }; }}
      />
      {#if draft.header.mode === 'skip'}
        <label class="flex items-center gap-2 text-sm text-text">
          Rows to skip
          <input id="skip-rows" type="number" min="0" step="1" class="{MONO_INPUT} w-20" bind:value={draft.header.rows} />
        </label>
      {/if}
    </div>
    <p class={HINT}>
      {draft.header.mode === 'auto'
        ? 'Uses the first line that contains every required column. Handy when exports start with a few lines of account details.'
        : 'The header is the first line after the skipped rows.'}
    </p>
  </div>
</EditorSection>
