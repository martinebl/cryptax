<script lang="ts">
  import type { RowKind } from '$lib/types';
  import type { TypeStats } from '$lib/importers/custom';
  import KindBadge from '$lib/components/importers/editor/KindBadge.svelte';
  import Badge from '$lib/components/common/Badge.svelte';
  import { plural } from '$lib/text';
  import { BODY, EMPTY_BOX, FIELD_DESC, FIELD_TITLE, LINK_BUTTON, MUTED_LINK_BUTTON, SECONDARY_BUTTON } from '$lib/components/common/styles';
  import Icon from '$lib/components/common/Icon.svelte';

  interface Props {
    /** Undefined without a sample (or without a type column in it). */
    stats: TypeStats | undefined;
    fallback: RowKind | undefined;
    onadd: (values: string[]) => void;
  }

  const { stats, fallback, onadd }: Props = $props();

  /** A blank value can't get an `equals` rule (rules need a value), so it is left to the fallback. */
  const unmatched = $derived(stats?.values.filter((v) => v.kind === undefined && v.value !== '').map((v) => v.value) ?? []);
</script>

<div class="min-w-60 flex-2 rounded-lg border border-dashed border-border bg-bg p-3.5">
  <div class="mb-0.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
    <Icon name="eye" class="size-3.5 text-text" />
    <p class="flex-1 {FIELD_TITLE}">Check against your sample</p>
    <Badge variant="outlined" color="muted">Not editable</Badge>
  </div>
  {#if stats}
    <p class="mb-2.5 {FIELD_DESC}">
      Every type value found in your sample, and what your rules turn it into right now. This isn’t saved and isn’t a list of rules: to
      change a result, edit your rules, or use “Add a rule” to create one.
    </p>
    <ul class="overflow-hidden rounded-lg border border-border bg-surface" aria-label="Type values in your sample">
      {#each stats.values as v (v.value)}
        {@const viaFallback = v.ruleIndex < 0 && v.kind !== undefined}
        <li class="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-border-soft px-3 py-2 not-first:border-t {v.kind === undefined ? 'bg-danger-bg' : ''}">
          <span class="min-w-0 flex-auto font-mono text-xs text-text-heading">{v.value || '(blank)'}</span>
          <span class="font-mono text-xs text-text-muted">{plural(v.count, 'row')}</span>
          {#if v.value === ''}
            <span class="text-xs text-text-muted">uses the fallback</span>
          {:else if v.kind === undefined}
            <button type="button" class={LINK_BUTTON} onclick={() => onadd([v.value])}>Add a rule</button>
          {:else if viaFallback}
            <button type="button" class={MUTED_LINK_BUTTON} onclick={() => onadd([v.value])}>Add a rule</button>
          {/if}
          <span aria-hidden="true" class="text-text-muted">→</span>
          <KindBadge kind={v.kind} suffix={viaFallback && fallback ? ' (fallback)' : ''} />
        </li>
      {/each}
    </ul>
    {#if unmatched.length > 1}
      <button type="button" class="{SECONDARY_BUTTON} mt-2.5" onclick={() => onadd(unmatched)}>Add rules for {unmatched.length} unmatched values</button>
    {/if}
  {:else}
    <p class="mt-2 {EMPTY_BOX} {BODY}">
      Load a sample to see every type value in it, how many rows have it, and what your rules turn it into.
    </p>
  {/if}
</div>
