<script lang="ts">
  import type { PriceBatch, PriceSet, Transaction } from '$lib/types';
  import type { PriceFile, PriceFileDraft } from '$lib/prices/price-file';
  import { openPriceFile, priceBatches, pricedRows, readPriceRows } from '$lib/prices/price-file';
  import type { PriceSection } from '$lib/prices/price-file-issues';
  import { priceChecklist, priceFileIssues } from '$lib/prices/price-file-issues';
  import { impactLines, previewSummary } from '$lib/prices/price-file-summary';
  import type { NeededDay } from '$lib/prices';
  import { repriceableCount } from '$lib/prices';
  import { editorStatus, isMissing, sectionState, visibleIssues } from '$lib/csv-editor';
  import EditorLayout from '$lib/components/csv-editor/EditorLayout.svelte';
  import FileBar from '$lib/components/csv-editor/FileBar.svelte';
  import StatusPanel from '$lib/components/csv-editor/StatusPanel.svelte';
  import { DELIMITER_LABELS, sectionHref } from '$lib/components/csv-editor/labels';
  import { PRICE_SECTION_IDS, PRICE_SECTION_LABELS } from '$lib/components/prices/labels';
  import AssetCurrencySection from '$lib/components/prices/editor/AssetCurrencySection.svelte';
  import PriceColumnsSection from '$lib/components/prices/editor/PriceColumnsSection.svelte';
  import PriceFormatSection from '$lib/components/prices/editor/PriceFormatSection.svelte';
  import PriceImpact from '$lib/components/prices/editor/PriceImpact.svelte';
  import PricePreview from '$lib/components/prices/editor/PricePreview.svelte';
  import { plural } from '$lib/text';

  interface Props {
    sets: readonly PriceSet[];
    needed: readonly NeededDay[];
    /** Imported transactions, to count those the new prices can price. */
    transactions: readonly Transaction[];
    onAdd: (batches: PriceBatch[], reprice: boolean) => Promise<void>;
    onCancel: () => void;
  }

  const { sets, needed, transactions, onAdd, onCancel }: Props = $props();

  const PREVIEW_ROWS = 8;

  let file = $state<PriceFile | null>(null);
  let draft = $state<PriceFileDraft | null>(null);
  let saveAttempted = $state(false);
  let reprice = $state(true);
  let saving = $state(false);
  let saveError = $state('');

  const rows = $derived(file && draft ? readPriceRows(draft, file) : []);
  const issues = $derived(file && draft ? priceFileIssues(draft, file, rows) : []);
  const gentle = $derived(!saveAttempted);
  const shown = $derived(visibleIssues(issues, gentle));
  const items = $derived(gentle && issues.some(isMissing) ? priceChecklist(issues) : []);
  const status = $derived(editorStatus(issues, shown, items));
  const clean = $derived(file !== null && !issues.some((i) => i.sev === 'error'));
  const batches = $derived(clean && file ? priceBatches(rows, file.name) : []);
  const repriceable = $derived(repriceableCount(transactions, batches));
  const priceCount = $derived(pricedRows(rows).length);

  const statusItems = $derived(items.map((i) => ({ ...i, href: sectionHref(PRICE_SECTION_IDS[i.section]) })));
  const statusIssues = $derived(
    shown.map((i) => ({ ...i, href: sectionHref(PRICE_SECTION_IDS[i.section]), sectionLabel: PRICE_SECTION_LABELS[i.section] })),
  );
  const section = (s: PriceSection) => ({ badge: sectionState(issues, gentle, s), issues: shown.filter((i) => i.section === s) });

  const load = async (chosen: File) => {
    const opened = openPriceFile(chosen.name, await chosen.text());
    file = opened.file;
    draft = opened.draft;
    saveAttempted = false;
    saveError = '';
  };

  const add = async () => {
    if (!file || issues.some((i) => i.sev === 'error')) {
      saveAttempted = true;
      return;
    }
    saving = true;
    saveError = '';
    try {
      await onAdd(batches, reprice && repriceable > 0);
    } catch (e) {
      saveError = e instanceof Error ? e.message : 'Failed to add the prices';
    } finally {
      saving = false;
    }
  };

  const blocked = $derived(status.errors > 0);
  const note = $derived(
    saveError ? saveError
    : !file ? 'Choose a file to add its prices.'
    : status.tone === 'todo' ? 'Adding checks that everything is filled in.'
    : blocked ? `${plural(status.errors, 'problem')} to fix first`
    : status.tone === 'warnings' ? 'You can add with warnings.'
    : '',
  );
</script>

<EditorLayout
  back="← Price data"
  title="Add price data"
  intro="Daily prices from a CSV, for example a Yahoo Finance export or the list of missing prices you filled in. Check what was read, then add it."
  saveLabel={saving ? 'Adding…' : priceCount > 0 && clean ? `Add ${plural(priceCount, 'price')}` : 'Add prices'}
  saveDisabled={!file || blocked || saving}
  {note}
  noteDanger={!!saveError || (blocked && status.tone !== 'todo')}
  onSave={add}
  {onCancel}
>
  {#snippet top()}
    <FileBar
      file={file
        ? { name: file.name, meta: `${plural(file.table.rows.length, 'row')} · ${plural(file.table.headers.length, 'column')} · ${DELIMITER_LABELS[draft?.delimiter ?? ',']}` }
        : undefined}
      label="File"
      inputLabel="Price file"
      note="Not stored as a file, only the prices."
      replaceLabel="Choose another file"
      empty={{
        title: 'Choose a file with daily prices',
        text: 'A CSV with a date and a price on each row, such as a Yahoo Finance export or the list of missing prices you filled in. Only the prices are kept, not the file.',
        button: 'Choose a CSV file',
      }}
      large={true}
      onload={load}
    />
  {/snippet}

  {#if file && draft}
    <AssetCurrencySection bind:draft {file} {...section('what')} {gentle} />
    <PriceColumnsSection bind:draft {file} {...section('columns')} />
    <PriceFormatSection bind:draft {file} {...section('format')} />
  {/if}

  {#snippet aside()}
    {#if file}
      <StatusPanel {status} items={statusItems} issues={statusIssues} verb="add" readyText="Ready to add. Every row reads correctly." />
      <PriceImpact lines={impactLines(sets, batches, needed)} {repriceable} bind:reprice />
    {/if}
    <PricePreview
      rows={rows.slice(0, PREVIEW_ROWS)}
      draft={draft ?? undefined}
      summary={file && draft ? previewSummary(draft, rows, issues) : undefined}
    />
  {/snippet}
</EditorLayout>
