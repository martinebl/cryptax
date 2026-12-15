<script lang="ts">
  import type { CustomImporterConfig, FeeCurrencySource, QuoteCurrencySource } from '$lib/types';
  import type { ConfigIssue, SectionState, WorkedExample } from '$lib/importers/custom';
  import { PREPROCESSORS } from '$lib/preprocessors';
  import { sourceForMode } from '$lib/csv-editor';
  import { SECTION_IDS } from '$lib/components/importers/labels';
  import EditorSection from '$lib/components/csv-editor/EditorSection.svelte';
  import Segmented from '$lib/components/common/Segmented.svelte';
  import CurrencyExamples from '$lib/components/importers/editor/CurrencyExamples.svelte';
  import QuoteCurrencyHelp from '$lib/components/importers/editor/QuoteCurrencyHelp.svelte';
  import ColumnRef from '$lib/components/csv-editor/ColumnRef.svelte';
  import { FIELD_DESC, FIELD_TITLE, HINT, INPUT, LABEL, MONO_INPUT, SELECT } from '$lib/components/common/styles';

  interface Props {
    draft: CustomImporterConfig;
    badge: SectionState;
    issues: ConfigIssue[];
    /** Undefined without a sample. */
    examples: WorkedExample[] | undefined;
    /** A column's first sample value, or undefined when there is none to show. */
    firstValue: (column: string) => string | undefined;
  }

  let { draft = $bindable(), badge, issues, examples, firstValue }: Props = $props();

  type QuoteMode = QuoteCurrencySource['mode'] | 'none';
  type FeeMode = FeeCurrencySource['mode'] | 'auto';

  const QUOTE_MODES: { value: QuoteMode; label: string }[] = [
    { value: 'none', label: 'Nowhere' },
    { value: 'fixed', label: 'Nowhere, but it’s always the same' },
    { value: 'column', label: 'In a column of its own' },
    { value: 'embedded', label: 'Next to the number, in the same cell' },
  ];

  const FEE_MODES: { value: FeeMode; label: string }[] = [
    { value: 'auto', label: 'Automatic: quote currency, else the asset' },
    { value: 'quote', label: 'Always the quote currency' },
    { value: 'asset', label: 'Always the asset itself' },
    { value: 'fixed', label: 'Same for every row' },
    { value: 'column', label: 'In a column of its own' },
    { value: 'embedded', label: 'Next to the number in the Fee cell (“0.5 EUR”)' },
  ];

  /** A fresh source for a mode, keeping a code or column the user already entered. */
  const sourceFor = (mode: FeeMode | QuoteMode, current: FeeCurrencySource | undefined): FeeCurrencySource | undefined => {
    if (mode === 'none' || mode === 'auto') return undefined;
    if (mode === 'quote' || mode === 'asset') return { mode };
    const kept = current?.mode === 'quote' || current?.mode === 'asset' ? undefined : current;
    return sourceForMode(mode, kept) as QuoteCurrencySource;
  };

  const togglePreprocessor = (id: string) => {
    draft.preprocessors = draft.preprocessors.includes(id)
      ? draft.preprocessors.filter((p) => p !== id)
      : [...draft.preprocessors, id];
  };
</script>

{#snippet codeInput(source: { value: string }, id: string)}
  <label class="mt-2.5 flex items-center gap-2 text-sm text-text">
    Currency code
    <input {id} class="{MONO_INPUT} w-24" maxlength="10" placeholder="EUR" bind:value={source.value} />
  </label>
{/snippet}

<EditorSection id={SECTION_IDS.currencies} number={5} title="Currencies & options" badge={badge} {issues}>
  <div class="mb-5">
    <span class={FIELD_TITLE}>Quote currency</span>
    <p class="mb-2 {FIELD_DESC}">
      The currency that Total value and Unit price are in. A crypto quote (BTC, USDT…) turns a buy or sell into a crypto-to-crypto trade.
      Where is its code (EUR, USD…) written?
    </p>
    <Segmented
      label="Quote currency"
      options={QUOTE_MODES}
      value={draft.quoteCurrency?.mode ?? 'none'}
      onchange={(mode) => { draft.quoteCurrency = sourceFor(mode, draft.quoteCurrency) as QuoteCurrencySource | undefined; }}
    />
    <QuoteCurrencyHelp {draft} {firstValue} />
    {#if draft.quoteCurrency?.mode === 'fixed'}
      {@render codeInput(draft.quoteCurrency, 'quote-value')}
    {:else if draft.quoteCurrency?.mode === 'column'}
      <p class="mt-2"><ColumnRef column={draft.quoteCurrency.column} href="#{SECTION_IDS.columns}" /></p>
    {/if}
  </div>

  <div class="mb-4">
    <label for="fee-mode" class={LABEL}>Fee currency</label>
    <select
      id="fee-mode"
      class={SELECT}
      value={draft.feeCurrency?.mode ?? 'auto'}
      onchange={(e) => { draft.feeCurrency = sourceFor(e.currentTarget.value as FeeMode, draft.feeCurrency); }}
    >
      {#each FEE_MODES as m (m.value)}
        <option value={m.value}>{m.label}</option>
      {/each}
    </select>
    {#if draft.feeCurrency?.mode === 'fixed'}
      {@render codeInput(draft.feeCurrency, 'fee-value')}
    {:else if draft.feeCurrency?.mode === 'column'}
      <p class="mt-2"><ColumnRef column={draft.feeCurrency.column} href="#{SECTION_IDS.columns}" /></p>
    {/if}
  </div>

  <CurrencyExamples {draft} {examples} />

  <div class="flex flex-wrap gap-x-6 gap-y-4">
    <div class="min-w-56 flex-1">
      <label for="notes-prefix" class={LABEL}>Notes prefix</label>
      <input id="notes-prefix" class={INPUT} placeholder="Optional, e.g. tx: " bind:value={draft.notesPrefix} />
      <p class={HINT}>Added before the Notes column's text.</p>
    </div>
    <fieldset class="min-w-64 flex-1">
      <legend class={LABEL}>Import options</legend>
      {#each Object.values(PREPROCESSORS) as p (p.id)}
        <label class="flex cursor-pointer items-start gap-2.5">
          <input type="checkbox" class="mt-1 size-4 shrink-0 accent-accent" checked={draft.preprocessors.includes(p.id)} onchange={() => togglePreprocessor(p.id)} />
          <span>
            <span class="block text-sm text-text-heading">{p.label}</span>
            <span class="block {FIELD_DESC}">{p.description}</span>
          </span>
        </label>
      {/each}
    </fieldset>
  </div>
</EditorSection>
