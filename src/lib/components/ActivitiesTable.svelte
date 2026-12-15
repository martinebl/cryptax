<script lang="ts">
    import type { Transaction } from "$lib/types";
    import Table from "$lib/components/common/Table.svelte";
    import Badge from "$lib/components/common/Badge.svelte";

    interface Props {
        transactions: Transaction[];
    }

    let { transactions }: Props = $props();
    let sortedTransactions = $derived(
        [...transactions].sort((a, b) => b.date.getTime() - a.date.getTime())
    );

    const typeBadgeColor = (type: string) => {
        const map: Record<string, 'default' | 'success' | 'danger' | 'purple' | 'amber' | 'blue'> = {
            transfer: 'default',
            buy: 'success',
            sell: 'danger',
            trade: 'purple',
            fee: 'amber',
            mining: 'default',
            staking: 'blue',
            airdrop: 'purple',
        };
        return map[type] ?? 'default';
    };

    const txAsset = (tx: Transaction) =>
        tx.type === 'sell'
            ? (tx.fromAsset ?? tx.toAsset ?? tx.feeAsset ?? '—')
            : (tx.toAsset ?? tx.fromAsset ?? tx.feeAsset ?? '—');
    const txAmount = (tx: Transaction) =>
        tx.type === 'sell'
            ? (tx.fromAmount ?? tx.toAmount ?? tx.feeAmount)
            : (tx.toAmount ?? tx.fromAmount ?? tx.feeAmount);
    const txDirection = (tx: Transaction) =>
        tx.type === 'sell' ? '-' : tx.toAmount ? '+' : tx.fromAmount ? '-' : '';
    const isTrade = (tx: Transaction) => tx.type === 'trade' && tx.fromAsset && tx.toAsset;

    const filterFn = (tx: Transaction, q: string) =>
        tx.type.includes(q) ||
        txAsset(tx).toLowerCase().includes(q) ||
        (tx.exchange ?? '').toLowerCase().includes(q) ||
        tx.date.toISOString().slice(0, 10).includes(q) ||
        tx.type == 'trade' && (tx.fromAsset?.toLowerCase().includes(q) ?? false);
</script>

<Table rows={sortedTransactions} {filterFn} title="All Activity">
    {#snippet headers()}
        <th class="px-4 py-3">Date</th>
        <th class="px-4 py-3">Type</th>
        <th class="px-4 py-3">Asset</th>
        <th class="px-4 py-3 text-right">Amount</th>
        <th class="px-4 py-3 text-right">Fee</th>
        <th class="px-4 py-3">Source</th>
    {/snippet}
    {#snippet compactRow(tx)}
        {@const amount = txAmount(tx)}
        <span class="flex items-center gap-2">
            <span class="font-mono text-text-heading">{tx.date.toISOString().slice(0, 10)}</span>
            <Badge color={typeBadgeColor(tx.type)}>{tx.type}</Badge>
        </span>
        <span class="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs">
            {#if isTrade(tx)}
                <span class="font-medium text-text-heading">{tx.fromAsset} → {tx.toAsset}</span>
                <span class="font-mono"><span class="text-negative">-{tx.fromAmount?.toFormat(8)}</span> / <span class="text-positive">+{tx.toAmount?.toFormat(8)}</span></span>
            {:else}
                <span class="font-medium text-text-heading">{txAsset(tx)}</span>
                {#if amount}
                    <span class="font-mono {txDirection(tx) === '+' ? 'text-positive' : txDirection(tx) === '-' ? 'text-negative' : ''}">{txDirection(tx)}{amount.toFormat(8)}</span>
                {/if}
            {/if}
            {#if tx.feeAmount && tx.feeAmount.gt(0)}
                <span class="font-mono text-text-muted">fee {tx.feeAmount.toFormat(8)} {tx.feeAsset}</span>
            {/if}
        </span>
    {/snippet}
    {#snippet row(tx)}
        {@const amount = txAmount(tx)}
        <td class="px-4 py-3 font-mono text-text-heading">
            {tx.date.toISOString().slice(0, 10)}
        </td>
        <td class="px-4 py-3">
            <Badge color={typeBadgeColor(tx.type)}>{tx.type}</Badge>
        </td>
        <td class="px-4 py-3 font-medium text-text-heading">
            {#if isTrade(tx)}
                <span class="text-negative">{tx.fromAsset}</span>
                <span class="text-text mx-1">→</span>
                <span class="text-positive">{tx.toAsset}</span>
            {:else}
                {txAsset(tx)}
            {/if}
        </td>
        <td class="px-4 py-3 text-right font-mono text-text-heading">
            {#if isTrade(tx)}
                <span class="text-negative">-{tx.fromAmount?.toFormat(8)}</span>
                <span class="text-text mx-1">/</span>
                <span class="text-positive">+{tx.toAmount?.toFormat(8)}</span>
            {:else if amount}
                <span class={txDirection(tx) === '+' ? 'text-positive' : txDirection(tx) === '-' ? 'text-negative' : ''}>
                    {txDirection(tx)}{amount.toFormat(8)}
                </span>
            {:else}
                —
            {/if}
        </td>
        <td class="px-4 py-3 text-right font-mono text-text">
            {#if tx.feeAmount && tx.feeAmount.gt(0)}
                {tx.feeAmount.toFormat(8)} {tx.feeAsset}
            {:else}
                —
            {/if}
        </td>
        <td class="px-4 py-3 text-text">{tx.exchange ?? '—'}</td>
    {/snippet}
</Table>
