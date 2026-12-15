<script lang="ts">
  import type { CustomImporterConfig } from '$lib/types';
  import type { ConfigIssue, SectionState } from '$lib/importers/custom';
  import {
    COLUMN_ROLES,
    ROLE_LABELS,
    addColumn,
    applySuggestions,
    columnForRole,
    columnRows,
    coreRoles,
    removeColumn,
    renameColumn,
    setRole,
    suggestHeader,
    suggestRoles,
    toggleRequired,
  } from '$lib/importers/custom';
  import { SECTION_IDS } from '$lib/components/importers/labels';
  import EditorSection from '$lib/components/csv-editor/EditorSection.svelte';
  import type { ColumnRole, ColumnRow } from '$lib/importers/custom';
  import ColumnTable from '$lib/components/csv-editor/ColumnTable.svelte';
  import type { ColumnView } from '$lib/components/csv-editor/columns';
  import RoleGuide from '$lib/components/csv-editor/RoleGuide.svelte';
  import Icon from '$lib/components/common/Icon.svelte';
  import { importerRoleGuide } from '$lib/components/importers/role-guide';
  import { plural } from '$lib/text';
  import { BODY, INSET_PANEL, LINK_BUTTON, MONO_INPUT, MUTED_LINK_BUTTON, SECONDARY_BUTTON, TONE_BOX, TONE_TEXT } from '$lib/components/common/styles';

  interface Props {
    draft: CustomImporterConfig;
    /** Columns kept in the table without a sample (from the saved config and "Add column"). */
    listed: string[];
    badge: SectionState;
    issues: ConfigIssue[];
    gentle: boolean;
    /** A brand-new importer: the role guide starts open. */
    fresh: boolean;
    /** The sample's header row; empty without a sample. */
    headers: string[];
    /** The sample's first data row, by header. */
    firstRow: Record<string, string> | undefined;
    /** Picks a date format for the sample's dates; applied when the date column changes. */
    fitDates: (c: CustomImporterConfig) => CustomImporterConfig;
  }

  let { draft = $bindable(), listed = $bindable(), badge, issues, gentle, fresh, headers: sampleHeaders, firstRow, fitDates }: Props = $props();

  let newColumn = $state('');

  const hasSample = $derived(sampleHeaders.length > 0);
  /** A column's first sample value; undefined without a sample, when the sample lacks the column, or when it is blank. */
  const firstValue = (column: string): string | undefined =>
    firstRow && sampleHeaders.includes(column) ? (firstRow[column] ?? '').trim() || undefined : undefined;
  const rows = $derived(columnRows(draft, sampleHeaders, listed));
  const coreRoleSet = $derived(new Set(coreRoles(draft)));
  const suggestions = $derived(suggestRoles(draft, sampleHeaders));
  const suggestedRoles = $derived(new Map(suggestions.map((s) => [s.column, s.role])));
  const roleOptions = COLUMN_ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }));

  type Row = ColumnRow & ColumnView<ColumnRole>;
  const views = $derived(
    rows.map((row): Row => ({ ...row, role: row.roles[0], suggestion: suggestedRoles.get(row.name), warn: row.inSample === false })),
  );
  const shownValue = (row: Row): string =>
    !firstRow || row.inSample === false ? '—' : (firstRow[row.name] ?? '').trim() || '(blank)';

  const stripRoles = $derived(COLUMN_ROLES.filter((r) => r !== 'feeCurrency' && (r !== 'type' || draft.type.mode === 'column')));

  const edit = (next: CustomImporterConfig) => {
    draft = next.columns.date !== draft.columns.date ? fitDates(next) : next;
  };

  const add = () => {
    const name = newColumn.trim();
    if (name === '') return;
    draft = addColumn(draft, name);
    listed = [...listed.filter((c) => c !== name), name];
    newColumn = '';
  };

  const remove = (name: string) => {
    edit(removeColumn(draft, name));
    listed = listed.filter((c) => c !== name);
  };

  const rename = (from: string, to: string) => {
    edit(renameColumn(draft, from, to));
    listed = listed.filter((c) => c !== from);
  };
</script>

<EditorSection id={SECTION_IDS.columns} number={2} title="Columns" badge={badge} {issues}>
  {#snippet intro()}
    One row per column in your file. Give a role to each column Kryptally should read. Columns marked
    <span class="font-semibold text-text-heading">In every file</span> identify this format: a file is recognised only if it has
    all of them. Date, Asset, Amount and Type are always included, so they follow the column you pick.
  {/snippet}

  <RoleGuide entries={importerRoleGuide(draft)} open={fresh} {firstValue} />

  <ul class="mb-3.5 flex flex-wrap gap-1.5" aria-label="Roles">
    {#each stripRoles as role (role)}
      {@const column = columnForRole(draft, role)}
      {@const needed = coreRoleSet.has(role)}
      <li
        class="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs
          {column ? 'border-border bg-bg-card text-text-heading'
          : needed && !gentle ? `${TONE_BOX.danger} ${TONE_TEXT.danger}`
          : 'border-dashed border-border text-text-muted'}"
      >
        <span class="font-semibold">{ROLE_LABELS[role]}{needed ? '*' : ''}</span>
        <span class="font-mono">{column ?? (needed ? 'needed' : '—')}</span>
      </li>
    {/each}
  </ul>

  <ColumnTable
    rows={views}
    roles={roleOptions}
    noneLabel="Not used"
    caption="Columns in the file"
    valuesHeader={hasSample ? 'First value' : 'Example'}
    values={shownValue}
    onrole={(column, role, replacing) => { draft = setRole(draft, column, role, replacing, (d, r) => (r === 'date' ? fitDates(d) : d)); }}
    onapplyall={() => edit(applySuggestions(draft, suggestions))}
  >
    {#snippet leadHeader()}<th scope="col" class="w-32 px-3.5 py-2">In every file</th>{/snippet}
    {#snippet leadCell(row)}
      <td class="px-3.5 py-2 align-middle">
        {#if row.locked}
          <span class="inline-flex items-center gap-1.5 text-xs text-text-heading" title="Always required: this column holds the {ROLE_LABELS[row.roles[0] ?? 'date'].toLowerCase()}">
            <Icon name="lock" class="size-3" />
            Required
          </span>
        {:else}
          <label class="inline-flex cursor-pointer items-center gap-1.5 text-xs text-text">
            <input type="checkbox" class="size-4 accent-accent" checked={row.required} onchange={() => { draft = toggleRequired(draft, row.name); }} aria-label="Require {row.name} in every file" />
            {row.required ? 'Required' : 'Optional'}
          </label>
        {/if}
      </td>
    {/snippet}
    {#snippet nameExtra(row)}
      {#if row.inSample === false}
        {@const instead = suggestHeader(draft, row.name, sampleHeaders)}
        <span class="mt-1 flex flex-wrap items-center gap-1.5">
          <span class="text-xs font-semibold text-warning">Not in your sample</span>
          {#if instead}
            <button type="button" class={LINK_BUTTON} onclick={() => rename(row.name, instead)}>Use “{instead}”</button>
          {/if}
          <button type="button" class={MUTED_LINK_BUTTON} onclick={() => remove(row.name)}>Remove</button>
        </span>
      {/if}
    {/snippet}
    {#snippet roleExtra(row)}
      {#each row.roles.slice(1) as role (role)}
        <span class="mt-1 mr-1 inline-flex items-center gap-1 rounded-md border border-border px-1.5 text-xs text-text">
          also {ROLE_LABELS[role]}
          <button type="button" class="cursor-pointer border-none bg-transparent p-0 text-text-muted hover:text-danger" aria-label="Stop using {row.name} as {ROLE_LABELS[role]}" onclick={() => edit(setRole(draft, row.name, null, role))}>✕</button>
        </span>
      {/each}
    {/snippet}
    {#snippet empty()}
      <td colspan="4" class="px-3.5 py-5 text-center {BODY}">
        Load a sample to list its columns here, or add them one by one below.
      </td>
    {/snippet}
  </ColumnTable>

  <form class="mt-3 flex flex-wrap items-center gap-2" onsubmit={(e) => { e.preventDefault(); add(); }}>
    <label for="add-column" class="text-sm text-text">{hasSample ? 'Column not in this sample?' : 'Add a column by its header name'}</label>
    <input id="add-column" class="{MONO_INPUT} min-w-48 flex-1" placeholder="Exact header name" bind:value={newColumn} />
    <button type="submit" class={SECONDARY_BUTTON}>Add column</button>
  </form>

  <div class="mt-4 {INSET_PANEL} {BODY}">
    <span class="font-semibold text-text-heading">Recognised by {plural(draft.requiredColumns.length, 'column')}:</span>
    <span class="font-mono text-xs">{draft.requiredColumns.length > 0 ? draft.requiredColumns.join(' · ') : 'none yet'}</span>
    {#if hasSample && draft.requiredColumns.length > 0 && draft.requiredColumns.length <= 4}
      {@const candidate = columnForRole(draft, 'txId')}
      <p class="mt-1 text-xs text-text">
        Tip: also require a column only this exchange uses{#if candidate && !draft.requiredColumns.includes(candidate)}, such as <span class="font-mono">{candidate}</span>{/if}, so
        other exchanges' files with similar headers aren't picked up by mistake.
      </p>
    {/if}
  </div>
</EditorSection>
