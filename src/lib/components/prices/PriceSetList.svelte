<script lang="ts">
  import type { PriceSet } from '$lib/types';
  import { summarize } from '$lib/prices';
  import Badge from '$lib/components/common/Badge.svelte';
  import { BODY, DANGER_BUTTON, SECONDARY_BUTTON, SECTION, TONE_TEXT } from '$lib/components/common/styles';
  import { formatDayRange, plural } from '$lib/text';

  interface Props {
    sets: readonly PriceSet[];
    onAddMore: () => void;
    onRemove: (set: PriceSet) => void;
  }

  const { sets, onAddMore, onRemove }: Props = $props();

  const rows = $derived(sets.map((set) => ({ set, summary: summarize(set.prices) })));
</script>

<!-- The user's price sets: one row per asset and currency. -->
<section class={SECTION} aria-labelledby="price-sets-title">
  <h2 id="price-sets-title" class="mb-1.5 font-heading text-lg font-medium text-text-heading">Your price data</h2>
  <p class="mb-3 {BODY}">One row per asset and currency. Files for the same asset are merged; where they overlap, the newest file wins.</p>
  {#if rows.length === 0}
    <p class="text-sm text-text-muted">None yet.</p>
  {:else}
    <ul>
      {#each rows as { set, summary } (`${set.asset}|${set.currency}`)}
        <li class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border-soft py-3 first:border-t-0">
          <div class="flex w-28 items-center gap-2">
            <span class="font-mono text-sm font-semibold text-text-heading">{set.asset}</span>
            <Badge variant="outlined" color="muted">{set.currency}</Badge>
          </div>
          <div class="min-w-48 flex-1">
            {#if summary}
              <p class="text-sm text-text-heading">{formatDayRange(summary.from, summary.to)} · {plural(summary.days, 'day')}</p>
            {/if}
            <p class="text-xs text-text">
              {set.files.length > 0 ? `From ${set.files.join(', ')}` : 'Added before file names were kept'}
              {#if summary && summary.gaps > 0}
                <span class="font-semibold {TONE_TEXT.warning}"> · {plural(summary.gaps, 'day')} missing in this range</span>
              {/if}
            </p>
          </div>
          <div class="flex gap-2">
            <button type="button" class={SECONDARY_BUTTON} onclick={onAddMore}>Add more</button>
            <button type="button" class={DANGER_BUTTON} onclick={() => onRemove(set)} aria-label="Remove {set.asset} prices in {set.currency}">Remove</button>
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</section>
