<script lang="ts" generics="R extends string, T extends ColumnView<R>">
  import type { Snippet } from 'svelte';
  import type { ColumnView, RoleOption } from '$lib/components/csv-editor/columns';
  import Table from '$lib/components/common/Table.svelte';
  import Callout from '$lib/components/common/Callout.svelte';
  import { plural } from '$lib/text';
  import { PRIMARY_BUTTON, SELECT } from '$lib/components/common/styles';

  interface Props {
    rows: T[];
    /** The roles a column can have, in the page's order. */
    roles: readonly RoleOption<R>[];
    /** What no role is called ("Not used", "Ignored"). */
    noneLabel: string;
    caption: string;
    valuesHeader: string;
    /** A column's values as shown in the table; "—" when there are none. */
    values: (row: T) => string;
    onrole: (column: string, role: R | null, replacing: R | undefined) => void;
    /** Gives every suggested column its role; offers it in a bar above the table while there are suggestions. */
    onapplyall?: () => void;
    /** A leading column, such as the importer's "In every file". */
    leadHeader?: Snippet;
    leadCell?: Snippet<[T]>;
    /** More under the column name or the role select. */
    nameExtra?: Snippet<[T]>;
    roleExtra?: Snippet<[T]>;
    /** Shown in place of the rows when there are none. */
    empty?: Snippet;
  }

  const { rows, roles, noneLabel, caption, valuesHeader, values, onrole, onapplyall, leadHeader, leadCell, nameExtra, roleExtra, empty }: Props = $props();

  const labelOf = (role: R): string => roles.find((r) => r.value === role)?.label ?? role;
  const suggested = $derived(rows.filter((r) => r.suggestion !== undefined && r.role === undefined).length);
</script>

<!-- The Columns table: what each column of the file holds. Each role is on one column only. -->
{#if onapplyall && suggested > 0}
  <Callout tone="accent" icon="✦" class="mb-3.5">
    Kryptally has a guess for {plural(suggested, 'column')}. Click a suggestion below to use it, or use them all and check the result.
    {#snippet action()}
      <button type="button" class={PRIMARY_BUTTON} onclick={onapplyall}>
        {suggested === 1 ? 'Use the suggestion' : `Use all ${suggested} suggestions`}
      </button>
    {/snippet}
  </Callout>
{/if}

<Table {rows} {caption} key={(row) => row.name} rowClass={(row) => (row.warn ? 'bg-warning-bg' : '')} tableClass="min-w-xl" {empty}>
  {#snippet headers()}
    {#if leadHeader}{@render leadHeader()}{/if}
    <th scope="col" class="px-3.5 py-2">Column in file</th>
    <th scope="col" class="px-3.5 py-2">{valuesHeader}</th>
    <th scope="col" class="w-48 px-3.5 py-2">Role</th>
  {/snippet}
  {#snippet row(row)}
    {@const shown = values(row)}
    {#if leadCell}{@render leadCell(row)}{/if}
    <td class="min-w-0 px-3.5 py-2 align-middle">
      <span class="font-mono text-sm break-words {row.role ? 'font-medium text-text-heading' : 'text-text-muted'}">{row.name}</span>
      {#if row.note}<span class="mt-0.5 block text-xs text-text">{row.note}</span>{/if}
      {#if nameExtra}{@render nameExtra(row)}{/if}
    </td>
    <td class="max-w-48 truncate px-3.5 py-2 align-middle font-mono text-xs {shown === '—' ? 'text-text-faint' : 'text-text'}" title={shown}>
      {shown}
    </td>
    <td class="px-3.5 py-2 align-middle">
      <select
        class="{SELECT} w-full {row.role ? 'font-semibold' : 'text-text'}"
        aria-label="Role of {row.name}"
        value={row.role ?? ''}
        onchange={(e) => onrole(row.name, (e.currentTarget.value || null) as R | null, row.role)}
      >
        <option value="">{noneLabel}</option>
        {#each roles as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
      {#if row.suggestion && !row.role}
        {@const suggestion = row.suggestion}
        <button
          type="button"
          class="mt-1.5 flex w-full cursor-pointer items-center gap-1.5 rounded-md border border-accent-border bg-accent-bg px-2 py-1 text-left text-xs text-text-heading transition-colors hover:border-accent"
          aria-label="Use {labelOf(suggestion)} as the role of {row.name} (suggested)"
          onclick={() => onrole(row.name, suggestion, undefined)}
        >
          <span aria-hidden="true" class="font-bold text-accent">+</span>
          <span class="flex-1">Use as <strong class="font-bold">{labelOf(suggestion)}</strong></span>
          <span aria-hidden="true" class="font-semibold text-accent">Suggested</span>
        </button>
      {/if}
      {#if roleExtra}{@render roleExtra(row)}{/if}
    </td>
  {/snippet}
</Table>
