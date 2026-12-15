<script lang="ts">
  import { FIELD_DESC, INSET_PANEL, PANEL_TITLE } from '$lib/components/common/styles';

  /** The order prices are looked up in; the user's own data is step 2. */
  const STEPS = [
    { title: 'Fiat and stablecoins:', text: 'ECB rates; a stablecoin counts as 1 of the currency it tracks, such as USDT as 1 USD or EURC as 1 EUR.' },
    { title: 'Your price data:', text: 'the files on this page.', own: true },
    { title: 'CoinGecko:', text: 'free online lookup, in practice about the last year only.' },
    { title: 'Otherwise no price:', text: 'the transaction is listed under “still needed” and counts as 0 cost basis.' },
  ];
</script>

<aside class="{INSET_PANEL} w-full editor:w-editor-aside editor:shrink-0" aria-labelledby="price-order-title">
  <h2 id="price-order-title" class="mb-3 {PANEL_TITLE}">How a price is found</h2>
  <ol class="flex flex-col gap-2.5">
    {#each STEPS as step, i (step.title)}
      <li class="flex gap-2.5 text-sm leading-relaxed text-text">
        <span
          class="inline-flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-xs font-semibold
            {step.own ? 'bg-accent text-on-accent' : 'border border-border bg-surface text-text-muted'}"
        >{i + 1}</span>
        <span><span class="font-semibold text-text-heading">{step.title}</span> {step.text}</span>
      </li>
    {/each}
  </ol>
  <p class="mt-3.5 border-t border-border-soft pt-3 {FIELD_DESC}">
    A price must be for the transaction’s exact day (UTC). Prices in another currency are converted with that day’s ECB rate.
  </p>
</aside>
