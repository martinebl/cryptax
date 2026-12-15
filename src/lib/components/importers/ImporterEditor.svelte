<script lang="ts">
  import type { CustomImporterConfig, DateFormatId } from '$lib/types';
  import type { EditorMode, IssueSection } from '$lib/importers/custom';
  import {
    analyzeSample,
    checklist,
    detectSample,
    editorStatus,
    fitDateFormats,
    isGentle,
    sampleDateFit,
    knownColumns,
    normalizeRequired,
    previewRows,
    sampleTypeStats,
    sampleWarnings,
    sectionState,
    summarizePreview,
    validateConfig,
    visibleIssues,
    workedExamples,
  } from '$lib/importers/custom';
  import { guessDelimiter } from '$lib/csv';
  import EditorLayout from '$lib/components/csv-editor/EditorLayout.svelte';
  import FileBar from '$lib/components/csv-editor/FileBar.svelte';
  import StatusPanel from '$lib/components/csv-editor/StatusPanel.svelte';
  import { DELIMITER_LABELS, sectionHref } from '$lib/components/csv-editor/labels';
  import AutoDetection from '$lib/components/importers/editor/AutoDetection.svelte';
  import { SECTION_IDS, SECTION_LABELS } from '$lib/components/importers/labels';
  import FormatSection from '$lib/components/importers/editor/FormatSection.svelte';
  import ColumnsSection from '$lib/components/importers/editor/ColumnsSection.svelte';
  import DatesSection from '$lib/components/importers/editor/DatesSection.svelte';
  import TypeSection from '$lib/components/importers/editor/TypeSection.svelte';
  import CurrencySection from '$lib/components/importers/editor/CurrencySection.svelte';
  import PreviewPanel from '$lib/components/importers/editor/PreviewPanel.svelte';
  import Callout from '$lib/components/common/Callout.svelte';
  import { plural } from '$lib/text';

  interface Props {
    initial: CustomImporterConfig;
    mode: EditorMode;
    /** Name of the built-in this is a copy of, if any. */
    fromBuiltin?: string;
    /** Names the draft may not use (built-ins and other user importers). */
    takenNames: string[];
    onSave: (config: CustomImporterConfig) => Promise<void>;
    onCancel: () => void;
  }

  const { initial, mode, fromBuiltin, takenNames, onSave, onCancel }: Props = $props();

  const PREVIEW_ROWS = 8;

  // The editor works on its own copy of the initial value; nothing is persisted
  // until Save. The parent remounts the editor (keyed by id) to edit another config.
  // svelte-ignore state_referenced_locally
  let draft = $state<CustomImporterConfig>(normalizeRequired($state.snapshot(initial)));
  // svelte-ignore state_referenced_locally
  let listed = $state<string[]>(knownColumns(initial));
  let sample = $state<{ name: string; csv: string } | null>(null);
  let saveAttempted = $state(false);
  let saving = $state(false);
  let saveError = $state('');
  /** The date format the editor picked from the sample, shown as a note until the user changes the formats. */
  let autoPicked = $state<DateFormatId | undefined>(undefined);

  const analysis = $derived(sample ? analyzeSample(draft, sample.csv) : undefined);
  const rows = $derived(analysis ? previewRows(draft, analysis.table) : []);
  const coreMapped = $derived(draft.columns.date !== '' && draft.columns.asset !== '' && draft.columns.amount !== '');
  /** A column's first sample value; undefined without a sample, when the sample lacks the column, or when it is blank. */
  const firstValue = (column: string): string | undefined =>
    analysis?.headers.includes(column) ? (analysis.table.rows[0]?.[column] ?? '').trim() || undefined : undefined;
  const typeStats = $derived(analysis ? sampleTypeStats(draft, analysis.table) : undefined);

  const errors = $derived(validateConfig(draft, takenNames));
  const issues = $derived([...errors, ...(analysis ? sampleWarnings(draft, analysis) : [])]);
  const gentle = $derived(isGentle(mode, saveAttempted));
  const shown = $derived(visibleIssues(issues, gentle));
  const items = $derived(gentle && issues.some((i) => i.kind === 'missing') ? checklist(draft, issues) : []);
  const status = $derived(editorStatus(issues, shown, items));
  const blocked = $derived(status.errors > 0);
  const statusItems = $derived(items.map((i) => ({ ...i, href: sectionHref(SECTION_IDS[i.section]) })));
  const statusIssues = $derived(shown.map((i) => ({ ...i, href: sectionHref(SECTION_IDS[i.section]), sectionLabel: SECTION_LABELS[i.section] })));

  const section = (s: IssueSection) => ({ badge: sectionState(issues, gentle, s), issues: shown.filter((i) => i.section === s) });
  const nameError = $derived(shown.some((i) => i.field === 'name'));

  const title = $derived(mode === 'new' ? 'New importer' : mode === 'edit' ? 'Edit importer' : 'Duplicate importer');

  const loadSample = async (file: File) => {
    const csv = await file.text();
    // A fresh importer takes its separator from the first sample; the user can change it.
    if (!sample && mode === 'new') {
      draft.delimiter = guessDelimiter(csv);
    }
    sample = { name: file.name, csv };
    draft = fitDates(draft);
  };

  /** Puts first a date format that reads the sample, when the selected ones can't and the choice is unambiguous. */
  const fitDates = (c: CustomImporterConfig): CustomImporterConfig => {
    if (!sample) return c;
    const fitted = fitDateFormats(c, analyzeSample(c, sample.csv).table);
    if (fitted !== c) autoPicked = fitted.dateFormats[0];
    return fitted;
  };

  const save = async () => {
    if (errors.length > 0) {
      saveAttempted = true;
      return;
    }
    saving = true;
    saveError = '';
    try {
      await onSave(normalizeRequired($state.snapshot(draft)));
    } catch (e) {
      saveError = e instanceof Error ? e.message : 'Failed to save importer';
    } finally {
      saving = false;
    }
  };

  const saveNote = $derived(
    saveError ? saveError
    : status.tone === 'todo' ? 'Save checks that everything is filled in.'
    : blocked ? `${plural(status.errors, 'problem')} to fix first`
    : status.tone === 'warnings' ? 'You can save with warnings.'
    : '',
  );
</script>

<EditorLayout
  back="← All importers"
  {title}
  intro="Describe a CSV export where each row is one transaction. The preview updates as you go."
  saveLabel={saving ? 'Saving…' : mode === 'edit' ? 'Save changes' : 'Save importer'}
  saveDisabled={blocked || saving}
  note={saveNote}
  noteDanger={!!saveError || (blocked && status.tone !== 'todo')}
  onSave={save}
  {onCancel}
>
  {#snippet titleNote()}
    {#if fromBuiltin}Copy of {fromBuiltin}{:else if mode === 'edit'}Saved importer · {initial.name}{/if}
  {/snippet}

  {#snippet top()}
    {#if fromBuiltin}
      <Callout tone="info" icon="i" class="mb-4">
        <strong>A copy of the built-in {fromBuiltin} importer.</strong> The built-in stays as it is. Until you change the columns that
        identify this format, files will match both; on the Import page you can pick which one to use under Exchange format.
      </Callout>
    {/if}
    <FileBar
      file={sample && analysis
        ? { name: sample.name, meta: `${plural(analysis.table.rows.length, 'row')} · ${plural(analysis.headers.length, 'column')} · ${DELIMITER_LABELS[draft.delimiter]}` }
        : undefined}
      label="Sample"
      note="Only read here. Not imported or stored."
      replaceLabel="Replace"
      empty={mode === 'new'
        ? {
            title: 'Start with a sample of the export',
            text: 'Kryptally lists its columns, detects the separator, and previews the result. The file is only read here, never imported or stored.',
            button: 'Choose a CSV export',
          }
        : {
            title: 'No sample loaded',
            text: 'Load a recent export to check this importer against real rows. It is only read here, never stored.',
            button: 'Choose a CSV export',
          }}
      large={mode === 'new'}
      onload={loadSample}
      onremove={() => { sample = null; }}
    />
  {/snippet}

  <FormatSection bind:draft {...section('format')} {nameError} hasSample={!!analysis} />
  <ColumnsSection
    bind:draft
    bind:listed
    {...section('columns')}
    {gentle}
    fresh={mode === 'new'}
    headers={analysis?.headers ?? []}
    firstRow={analysis?.table.rows[0]}
    {fitDates}
  />
  <DatesSection
    bind:draft
    bind:autoPicked
    {...section('dates')}
    hasSample={!!analysis}
    firstDate={firstValue(draft.columns.date)}
    fit={analysis ? sampleDateFit(draft, analysis.table) : undefined}
  />
  <TypeSection bind:draft {...section('type')} stats={typeStats} />
  <CurrencySection bind:draft {...section('currencies')} examples={analysis ? workedExamples(rows) : undefined} {firstValue} />

  {#snippet aside()}
    <StatusPanel
      {status}
      items={statusItems}
      issues={statusIssues}
      verb="save"
      readyText={analysis ? 'Ready to save. Everything in your sample reads correctly.' : 'Ready to save'}
    />
    <AutoDetection
      hasSample={!!analysis}
      detection={sample && draft.requiredColumns.length > 0 ? detectSample(draft, sample.csv) : undefined}
      requiredCount={draft.requiredColumns.length}
      name={draft.name}
    />
    <PreviewPanel
      rows={rows.slice(0, PREVIEW_ROWS)}
      summary={analysis ? summarizePreview(rows) : undefined}
      hasSample={!!analysis}
      ready={coreMapped}
      fresh={mode === 'new'}
    />
  {/snippet}
</EditorLayout>
