<script lang="ts">
  import type { NeededDay } from '$lib/prices';
  import { groupNeeded, missingListCsv } from '$lib/prices';
  import Badge from '$lib/components/common/Badge.svelte';
  import { downloadText } from '$lib/download';
  import { BODY, CARD, FIELD_DESC, SECONDARY_BUTTON, TONE_BOX } from '$lib/components/common/styles';
  import { formatDayRange, plural } from '$lib/text';

  interface Props {
    needed: readonly NeededDay[];
    /** The currency the list asks prices in: the country's. */
    currency: string;
  }

  const { needed, currency }: Props = $props();

  const groups = $derived(groupNeeded(needed));
</script>

<!-- Prices imported transactions still lack: amber while any are missing, green when none are. -->
<section class="rounded-xl border p-5 {needed.length > 0 ? TONE_BOX.warning : TONE_BOX.success}" aria-labelledby="still-needed-title">
  <h2 id="still-needed-title" class="mb-1.5 font-heading text-lg font-medium text-text-heading">
    {needed.length > 0 ? `${plural(needed.length, 'price')} still needed` : 'Every transaction has a price'}
  </h2>
  <p class={BODY}>
    {#if needed.length > 0}
      These days had no price in your files or on CoinGecko when you imported, so those transactions count as 0 cost basis,
      which can make your gains look bigger than they are. Counted once per asset and day.
    {:else}
      Nothing is missing. Prices you add here are still used first the next time you import.
    {/if}
  </p>

  {#if groups.length > 0}
    <ul class="mt-3.5 {CARD}" aria-label="Prices still needed">
      {#each groups as group (group.asset)}
        <li class="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 border-t border-border-soft px-3.5 py-2.5 first:border-t-0">
          <span class="w-16 font-mono text-sm font-semibold text-text-heading">{group.asset}</span>
          <span class="flex-1 text-sm text-text">{formatDayRange(group.from, group.to)}</span>
          <span class="text-xs text-text">{plural(group.transactions, 'transaction')}</span>
          <Badge variant="outlined" color="amber">{plural(group.days.length, 'day')}</Badge>
        </li>
      {/each}
    </ul>
    <div class="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2">
      <button type="button" class={SECONDARY_BUTTON} onclick={() => downloadText('kryptally-missing-prices.csv', missingListCsv(needed, currency))}>
        Download list to fill in (CSV)
      </button>
      <span class={FIELD_DESC}>
        Columns: <span class="font-mono">ticker, date, currency, price</span>. Fill in the price column and add the file here.
      </span>
    </div>
  {/if}
</section>
