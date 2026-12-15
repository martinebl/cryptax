<script lang="ts">
  import type { PriceBatch, PriceSet, Transaction } from '$lib/types';
  import type { NeededDay } from '$lib/prices';
  import { summarize } from '$lib/prices';
  import { addedMessage } from '$lib/prices/price-file-summary';
  import PriceEditor from '$lib/components/prices/PriceEditor.svelte';
  import StillNeeded from '$lib/components/prices/StillNeeded.svelte';
  import PriceSetList from '$lib/components/prices/PriceSetList.svelte';
  import PriceLookupOrder from '$lib/components/prices/PriceLookupOrder.svelte';
  import ConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
  import Callout from '$lib/components/common/Callout.svelte';
  import { BODY, PRIMARY_BUTTON } from '$lib/components/common/styles';
  import { plural } from '$lib/text';

  interface Props {
    sets: readonly PriceSet[];
    needed: readonly NeededDay[];
    transactions: readonly Transaction[];
    /** The country's currency, which the missing list asks prices in. */
    currency: string;
    /** Stores the prices and, when asked, prices the transactions they cover; resolves to how many were priced. */
    onAdd: (batches: PriceBatch[], reprice: boolean) => Promise<number>;
    onRemove: (set: PriceSet) => Promise<void>;
  }

  const { sets, needed, transactions, currency, onAdd, onRemove }: Props = $props();

  let editing = $state(false);
  let banner = $state('');
  let pendingRemove = $state<PriceSet | null>(null);
  let removeError = $state('');

  const openEditor = () => {
    editing = true;
    banner = '';
    window.scrollTo(0, 0);
  };

  const add = async (batches: PriceBatch[], reprice: boolean) => {
    const priced = await onAdd(batches, reprice);
    banner = addedMessage(batches, priced);
    editing = false;
    window.scrollTo(0, 0);
  };

  const confirmRemove = async () => {
    if (!pendingRemove) return;
    const removed = pendingRemove;
    try {
      await onRemove(removed);
      banner = `Removed the ${removed.asset} prices in ${removed.currency}.`;
      pendingRemove = null;
    } catch (e) {
      removeError = e instanceof Error ? e.message : 'Failed to remove the prices';
    }
  };
</script>

<!-- The editor's add bar ends the page, resting on the site footer when scrolled to the bottom. -->
<section class="pt-16 {editing ? '' : 'pb-16'}">
  {#if editing}
    <PriceEditor {sets} {needed} {transactions} onAdd={add} onCancel={() => { editing = false; }} />
  {:else}
    <div class="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="mb-2 font-heading text-2xl font-medium text-text-heading">Price data</h1>
        <p class="max-w-2xl {BODY}">
          Add your own daily prices for dates or tokens CoinGecko doesn’t cover. They’re stored on this device and used before any online lookup.
        </p>
      </div>
      <button type="button" class={PRIMARY_BUTTON} onclick={openEditor}>Add price file</button>
    </div>

    {#if banner}
      <Callout tone="success" icon="✓" role="status" class="mb-6">{banner}</Callout>
    {/if}

    <div class="flex flex-col items-start gap-6 editor:flex-row">
      <div class="flex w-full min-w-0 flex-1 flex-col gap-6">
        <StillNeeded {needed} {currency} />
        <PriceSetList {sets} onAddMore={openEditor} onRemove={(set) => { pendingRemove = set; removeError = ''; }} />
      </div>
      <PriceLookupOrder />
    </div>
  {/if}
</section>

<ConfirmDialog
  open={pendingRemove !== null}
  title="Remove {pendingRemove?.asset} prices?"
  confirmLabel="Remove prices"
  error={removeError}
  onConfirm={confirmRemove}
  onCancel={() => { pendingRemove = null; }}
>
  {#if pendingRemove}
    This removes {plural(summarize(pendingRemove.prices)?.days ?? 0, 'day')} of {pendingRemove.asset} prices in {pendingRemove.currency} from this
    device. Transactions already priced with them keep their values.
  {/if}
</ConfirmDialog>
