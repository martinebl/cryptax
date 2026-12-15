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
  import EditorSection from '$lib/components/importers/editor/EditorSection.svelte';
  import Table from '$lib/components/common/Table.svelte';
  import ColumnTableRow from '$lib/components/importers/editor/ColumnTableRow.svelte';
  import RoleGuide from '$lib/components/importers/editor/RoleGuide.svelte';
  import Callout from '$lib/components/common/Callout.svelte';
  import { plural } from '$lib/text';
  import { BODY, INSET_PANEL, MONO_INPUT, PRIMARY_BUTTON, SECONDARY_BUTTON, TONE_BOX, TONE_TEXT } from '$lib/components/common/styles';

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

<EditorSection section="columns" number={2} title="Columns" badge={badge} {issues}>
  {#snippet intro()}
    One row per column in your file. Give a role to each column Kryptally should read. Columns marked
    <span class="font-semibold text-text-heading">In every file</span> identify this format: a file is recognised only if it has
    all of them. Date, Asset, Amount and Type are always included, so they follow the column you pick.
  {/snippet}

  <RoleGuide {draft} open={fresh} {firstValue} />

  {#if suggestions.length > 0}
    <Callout tone="accent" icon="✦" class="mb-3.5">
      Kryptally has a guess for {plural(suggestions.length, 'column')}. Click a suggestion below to use it, or use them all and check the result.
      {#snippet action()}
        <button type="button" class={PRIMARY_BUTTON} onclick={() => edit(applySuggestions(draft, suggestions))}>
          {suggestions.length === 1 ? 'Use the suggestion' : `Use all ${suggestions.length} suggestions`}
        </button>
      {/snippet}
    </Callout>
  {/if}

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

  <Table
    rows={rows}
    caption="Columns in the file"
    key={(row) => row.name}
    rowClass={(row) => (row.inSample === false ? 'bg-warning-bg' : '')}
    tableClass="min-w-xl"
  >
    {#snippet headers()}
      <th scope="col" class="w-32 px-3.5 py-2">In every file</th>
      <th scope="col" class="px-3.5 py-2">Column in file</th>
      <th scope="col" class="px-3.5 py-2">{hasSample ? 'First value' : 'Example'}</th>
      <th scope="col" class="w-48 px-3.5 py-2">Role</th>
    {/snippet}
    {#snippet row(row)}
      <ColumnTableRow
        {row}
        example={firstRow ? (firstRow[row.name] ?? '').trim() : undefined}
        suggestion={row.inSample === false ? suggestHeader(draft, row.name, sampleHeaders) : undefined}
        suggestedRole={suggestedRoles.get(row.name)}
        onrole={(role, replacing) => edit(setRole(draft, row.name, role, replacing))}
        ontoggle={() => { draft = toggleRequired(draft, row.name); }}
        onremove={() => remove(row.name)}
        onrename={(to) => rename(row.name, to)}
      />
    {/snippet}
    {#snippet empty()}
      <td colspan="4" class="px-3.5 py-5 text-center {BODY}">
        Load a sample to list its columns here, or add them one by one below.
      </td>
    {/snippet}
  </Table>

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
