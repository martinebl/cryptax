<script lang="ts">
  import type { SectionState } from '$lib/csv-editor';
  import type { PriceFile, PriceFileDraft, PriceSource } from '$lib/prices/price-file';
  import type { PriceIssue } from '$lib/prices/price-file-issues';
  import EditorSection from '$lib/components/csv-editor/EditorSection.svelte';
  import SourcePicker from '$lib/components/csv-editor/SourcePicker.svelte';
  import { sectionHref } from '$lib/components/csv-editor/labels';
  import { PRICE_SECTION_IDS } from '$lib/components/prices/labels';

  interface Props {
    draft: PriceFileDraft;
    file: PriceFile;
    badge: SectionState;
    issues: PriceIssue[];
    gentle: boolean;
  }

  let { draft = $bindable(), file, badge, issues, gentle }: Props = $props();

  const MODES = [
    { value: 'filename', label: 'From the file name' },
    { value: 'column', label: 'From a column' },
    { value: 'fixed', label: 'Same for every row' },
  ] as const;

  const columnsHref = sectionHref(PRICE_SECTION_IDS.columns);
</script>

<EditorSection id={PRICE_SECTION_IDS.what} number={1} title="Asset & currency" {badge} {issues} onfix={(fix) => { draft = fix.apply(draft); }}>
  <SourcePicker
    label="Asset"
    source={draft.asset}
    modes={MODES}
    fromFileName={{ value: file.fromName.asset, file: file.name }}
    column={draft.columns.asset}
    {columnsHref}
    placeholder="BTC"
    strict={!gentle}
    onchange={(source) => { draft.asset = source as PriceSource; }}
  />
  <SourcePicker
    label="Currency"
    source={draft.currency}
    modes={MODES}
    fromFileName={{ value: file.fromName.currency, file: file.name }}
    column={draft.columns.currency}
    {columnsHref}
    placeholder="EUR"
    strict={!gentle}
    onchange={(source) => { draft.currency = source as PriceSource; }}
  />
</EditorSection>
