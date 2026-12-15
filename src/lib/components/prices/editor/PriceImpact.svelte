<script lang="ts">
  import type { ImpactLine } from '$lib/prices/price-file-summary';
  import { plural } from '$lib/text';
  import { CARD, FIELD_DESC, FIELD_TITLE, PANEL_TITLE, TONE_TEXT } from '$lib/components/common/styles';

  interface Props {
    /** Empty until the file reads correctly. */
    lines: ImpactLine[];
    /** Imported transactions without a value that the new prices can price. */
    repriceable: number;
    reprice: boolean;
  }

  let { lines, repriceable, reprice = $bindable() }: Props = $props();
</script>

<!-- "What this adds": the prices, how they join the user's data, and the transactions they can price. -->
<div class="{CARD} px-4 py-3.5">
  <h3 class="mb-2 {PANEL_TITLE}">What this adds</h3>
  {#if lines.length === 0}
    <p class={FIELD_DESC}>Once the file reads correctly, you’ll see how it merges with your price data and which missing prices it fills.</p>
  {:else}
    <ul class="flex flex-col gap-1.5 text-sm leading-relaxed text-text">
      {#each lines as line (line.text)}
        <li class="flex gap-2">
          <span aria-hidden="true" class="shrink-0 font-bold {line.tone === 'ok' ? TONE_TEXT.success : 'text-text-faint'}">{line.tone === 'ok' ? '✓' : '·'}</span>
          <span>{line.text}</span>
        </li>
      {/each}
    </ul>
    {#if repriceable > 0}
      <label class="mt-3 flex cursor-pointer items-start gap-2.5 border-t border-border-soft pt-3">
        <input type="checkbox" class="mt-0.5 size-4 shrink-0 accent-accent" bind:checked={reprice} />
        <span>
          <span class="block {FIELD_TITLE}">Also price {plural(repriceable, 'imported transaction')} that {repriceable === 1 ? 'has' : 'have'} no value yet</span>
          <span class="block {FIELD_DESC}">Only transactions without a value are updated. Transactions that already have one keep it.</span>
        </span>
      </label>
    {/if}
  {/if}
</div>
