<script lang="ts">
  import type { SectionState } from '$lib/csv-editor';
  import type { PriceFile, PriceFileDraft, PriceRole } from '$lib/prices/price-file';
  import { PRICE_ROLES, PRICE_ROLE_LABELS, priceSuggestions, setPriceRole } from '$lib/prices/price-file';
  import type { PriceIssue } from '$lib/prices/price-file-issues';
  import EditorSection from '$lib/components/csv-editor/EditorSection.svelte';
  import ColumnTable from '$lib/components/csv-editor/ColumnTable.svelte';
  import RoleGuide from '$lib/components/csv-editor/RoleGuide.svelte';
  import type { ColumnView } from '$lib/components/csv-editor/columns';
  import { firstValues } from '$lib/components/csv-editor/columns';
  import { PRICE_SECTION_IDS, priceRoleGuide } from '$lib/components/prices/labels';

  interface Props {
    draft: PriceFileDraft;
    file: PriceFile;
    badge: SectionState;
    issues: PriceIssue[];
  }

  let { draft = $bindable(), file, badge, issues }: Props = $props();

  /** How many values the table shows per column. */
  const SHOWN_VALUES = 3;

  const roleOptions = PRICE_ROLES.map((value) => ({ value, label: PRICE_ROLE_LABELS[value] }));
  const suggestions = $derived(priceSuggestions(draft, file));

  const views = $derived(
    file.table.headers.map((name): ColumnView<PriceRole> => ({
      name,
      role: PRICE_ROLES.find((r) => draft.columns[r] === name),
      note: draft.notes[name],
      suggestion: suggestions.get(name),
    })),
  );

  const firstValue = (column: string): string | undefined =>
    file.table.rows.map((r) => (r[column] ?? '').trim()).find((v) => v !== '');
</script>

<EditorSection id={PRICE_SECTION_IDS.columns} number={2} title="Columns" {badge} {issues}>
  {#snippet intro()}
    Pick the column with the date and the one with the day’s price. Other columns, like Open, High and Volume, are ignored.
  {/snippet}

  <RoleGuide entries={priceRoleGuide(draft)} open={true} {firstValue} />

  <ColumnTable
    rows={views}
    roles={roleOptions}
    noneLabel="Ignored"
    caption="Columns in the price file"
    valuesHeader="First values"
    values={(row) => firstValues(file.table.rows, row.name, SHOWN_VALUES) || '—'}
    onrole={(column, role, replacing) => { draft = setPriceRole(draft, file, column, role, replacing); }}
  />
</EditorSection>
