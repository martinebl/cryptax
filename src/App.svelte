<script lang="ts">
  import type { CustomImporterConfig, PriceBatch, PriceSet, Transaction } from '$lib/types';
  import type { CostBasisMethod, CountryConfig } from '$lib/types/tax-rules';
  import { setCryptoConverter, setCurrentPriceFetcher } from '$lib/context';
  import { createCoinGeckoCryptoToFiatConverter, preflightResolve, setUserResolutions, type CoinListEntry } from '$lib/converters/coingecko';
  import { createFiatAndStablecoinConverter, createPriceSetConverter } from '$lib/converters/price-sets';
  import { mergeBatches, neededDays, removeSet, repriceTransactions } from '$lib/prices';
  import { createLayeredCryptoToFiatConverter } from '$lib/converters/layered';
  import { createFrankfurterFiatConverter } from '$lib/converters/frankfurter';
  import { createCoinGeckoCurrentPriceFetcher } from '$lib/converters/current-prices';
  import LandingPage from '$lib/components/LandingPage.svelte'
  import ImportPage from '$lib/components/ImportPage.svelte'
  import ResultsPage from '$lib/components/ResultsPage.svelte'
  import ImportersPage from '$lib/components/importers/ImportersPage.svelte'
  import PricesPage from '$lib/components/prices/PricesPage.svelte'
  import TestResultsPage from '$lib/components/TestResultsPage.svelte'
  import CoinDisambiguator from '$lib/components/CoinDisambiguator.svelte'
  import ThemeToggle from '$lib/components/common/ThemeToggle.svelte'
  import UpdateButton from '$lib/components/common/UpdateButton.svelte'
  import { availableCountries, findCountry, allowedCostBasisMethods } from '$lib/rules';
  import { createCustomImporterRepository, createIndexedDBStorage, createPriceSetRepository, createTransactionRepository } from '$lib/storage';
  import { initTheme } from '$lib/theme';
  import { version } from '../version.json';

  initTheme();

  const storage = createIndexedDBStorage();
  const COST_BASIS_METHOD_KEY = 'kryptally-cost-basis-method';


  let countryConfig = $state<CountryConfig | null>(null);
  let costBasisMethod = $state<CostBasisMethod | null>(null);

  // Loaded together (not two independent .then()s) so the method is never
  // validated against an allowed-list before the country itself is known.
  Promise.all([storage.get('kryptally-country'), storage.get(COST_BASIS_METHOD_KEY)]).then(
    ([savedCountry, savedMethod]) => {
      if (!savedCountry || countryConfig) return;
      const found = findCountry(savedCountry);
      if (!found) return;

      countryConfig = found;
      const allowed = allowedCostBasisMethods(found);
      const isValid = !!savedMethod && (allowed as string[]).includes(savedMethod);
      costBasisMethod = isValid ? (savedMethod as CostBasisMethod) : found.resolve(new Date()).costBasis.default;
      if (!isValid) {
        storage.set(COST_BASIS_METHOD_KEY, costBasisMethod).catch((e) => console.error('Failed to save cost-basis method', e));
      }
    },
  );

  const selectCountry = (countryCode: string) => {
    const found = findCountry(countryCode);
    if (!found) return;

    if (transactions.length > 0) {
      const ok = confirm(
        `Switching country will clear your imported transactions, as they were enriched in ${countryConfig?.currency}. Continue?`
      );
      if (!ok) return;
      transactions = [];
      txRepo.clear().catch((e) => console.error('Failed to clear stored transactions', e));
    }

    countryConfig = found;
    storage.set('kryptally-country', countryCode).catch((e) => console.error('Failed to save country selection', e));

    const allowed = allowedCostBasisMethods(found);
    const nextMethod = costBasisMethod && (allowed as string[]).includes(costBasisMethod)
      ? costBasisMethod
      : found.resolve(new Date()).costBasis.default;
    if (nextMethod !== costBasisMethod) {
      costBasisMethod = nextMethod;
      storage.set(COST_BASIS_METHOD_KEY, nextMethod).catch((e) => console.error('Failed to save cost-basis method', e));
    }
  };

  const selectCostBasisMethod = (method: CostBasisMethod) => {
    if (!countryConfig) return;
    if (!allowedCostBasisMethods(countryConfig).includes(method)) return;
    costBasisMethod = method;
    storage.set(COST_BASIS_METHOD_KEY, method).catch((e) => console.error('Failed to save cost-basis method', e));
  };

  const allowedMethodsForCountry = $derived(countryConfig ? allowedCostBasisMethods(countryConfig) : []);
  const effectiveCostBasisMethod = $derived(costBasisMethod ?? countryConfig?.defaultCostBasisMethod ?? 'fifo');

  const priceSetRepo = createPriceSetRepository(storage);
  // Replaced, never changed in place; the converters read the current value on every lookup.
  let priceSets = $state.raw<PriceSet[]>([]);
  priceSetRepo.load().then((stored) => {
    priceSets = stored;
  }).catch((e) => console.error('Failed to load stored price data', e));

  const fiatConverter = createFrankfurterFiatConverter();
  /** Steps 1 and 2 of the price lookup: fiat and stablecoins, then the user's own price data. */
  const offlineConverters = [createFiatAndStablecoinConverter(fiatConverter), createPriceSetConverter(() => priceSets, fiatConverter)];

  setCryptoConverter(createLayeredCryptoToFiatConverter([...offlineConverters, createCoinGeckoCryptoToFiatConverter()]));

  // Batched current-price lookup for "value today" / unrealized figures.
  setCurrentPriceFetcher(createCoinGeckoCurrentPriceFetcher(createFrankfurterFiatConverter()));

  let currentPage = $state('home');
  let transactions = $state<Transaction[]>([]);
  let pendingTransactions = $state<Transaction[]>([]);

  const txRepo = createTransactionRepository(storage);
  // An import that beats this load already holds the full store via merge()
  txRepo.load().then((stored) => {
    if (transactions.length === 0) transactions = stored;
  }).catch((e) => console.error('Failed to load stored transactions', e));
  let ambiguousCoins = $state<Record<string, CoinListEntry[]>>({});

  const customImporterRepo = createCustomImporterRepository(storage);
  let customImporters = $state<CustomImporterConfig[]>([]);
  customImporterRepo.list().then((stored) => {
    customImporters = stored;
  }).catch((e) => console.error('Failed to load custom importers', e));

  const navigate = (page: string) => {
    currentPage = page;
    window.scrollTo(0, 0);
  };

  const handleImport = async (imported: Transaction[]): Promise<{ newCount: number; dupCount: number }> => {
    const allTickers = [
      ...imported.map((t) => t.toAsset),
      ...imported.map((t) => t.fromAsset),
      ...imported.map((t) => t.feeAsset),
    ].filter((t): t is string => !!t);
    const uniqueTickers = [...new Set(allTickers)];

    const ambiguous = await preflightResolve(uniqueTickers);
    pendingTransactions = imported;
    ambiguousCoins = ambiguous;

    const result = await txRepo.merge(imported);
    transactions = result.transactions;
    pendingTransactions = [];
    return { newCount: result.newCount, dupCount: result.dupCount };
  };

  const handleDisambiguate = async (resolutions: Record<string, string>) => {
    setUserResolutions(resolutions);
    const result = await txRepo.merge(pendingTransactions);
    transactions = result.transactions;
    pendingTransactions = [];
    ambiguousCoins = {};
    navigate('results');
  };

  /** Prices imported transactions still lack, once per asset and UTC day. */
  const needed = $derived(neededDays(transactions));

  const addPrices = async (batches: PriceBatch[], reprice: boolean): Promise<number> => {
    const next = mergeBatches(priceSets, batches);
    await priceSetRepo.save(next);
    priceSets = next;
    if (!reprice || !countryConfig) return 0;
    // Only from the user's data: transactions without a value that the new prices cover.
    const result = await repriceTransactions(transactions, batches, createLayeredCryptoToFiatConverter(offlineConverters), countryConfig.currency);
    if (result.priced === 0) return 0;
    // The whole list goes back, so stored entries line up with it one to one.
    transactions = (await txRepo.merge(result.transactions)).transactions;
    return result.priced;
  };

  const removePrices = async (set: PriceSet) => {
    const next = removeSet(priceSets, set.asset, set.currency);
    await priceSetRepo.save(next);
    priceSets = next;
  };

  const clearTransactions = () => {
    const ok = confirm('This will remove all imported transactions stored in your browser. Continue?');
    if (!ok) return;
    transactions = [];
    txRepo.clear().catch((e) => console.error('Failed to clear stored transactions', e));
  };
</script>

<div class="flex min-h-svh flex-col">
  <!-- Nav -->
  <header class="border-b border-border bg-surface">
    <nav class="mx-auto flex min-h-16 max-w-page flex-wrap items-center justify-between gap-x-6 gap-y-2 px-6 py-3">
      <button
        class="flex cursor-pointer items-center gap-2.5 border-none bg-transparent"
        onclick={() => navigate('home')}
      >
        <span class="flex size-7.5 items-center justify-center rounded-full bg-text-heading text-nav font-bold text-accent">K</span>
        <span class="text-[19px] font-bold tracking-tight text-text-heading">Kryptally</span>
      </button>
      <div class="flex flex-wrap items-center gap-x-7 gap-y-2 text-nav max-md:gap-x-4">
        <button
          class="cursor-pointer border-none bg-transparent transition-colors
            {currentPage === 'home' ? 'font-semibold text-accent' : 'text-text-muted hover:text-text-heading'}"
          onclick={() => navigate('home')}
        >
          Home
        </button>
        <button
          class="border-none bg-transparent transition-colors
            {countryConfig ? 'cursor-pointer hover:text-text-heading' : 'cursor-not-allowed opacity-40'}
            {currentPage === 'import' ? 'font-semibold text-accent' : 'text-text-muted'}"
          disabled={!countryConfig}
          onclick={() => navigate('import')}
        >
          Import
        </button>
        <button
          class="cursor-pointer border-none bg-transparent transition-colors
            {currentPage === 'importers' ? 'font-semibold text-accent' : 'text-text-muted hover:text-text-heading'}"
          onclick={() => navigate('importers')}
        >
          Importers
        </button>
        <button
          class="border-none bg-transparent transition-colors
            {countryConfig ? 'cursor-pointer hover:text-text-heading' : 'cursor-not-allowed opacity-40'}
            {currentPage === 'prices' ? 'font-semibold text-accent' : 'text-text-muted'}"
          disabled={!countryConfig}
          onclick={() => navigate('prices')}
        >
          Prices
        </button>
        <button
          class="border-none bg-transparent transition-colors
            {countryConfig ? 'cursor-pointer hover:text-text-heading' : 'cursor-not-allowed opacity-40'}
            {currentPage === 'results' ? 'font-semibold text-accent' : 'text-text-muted'}"
          disabled={!countryConfig}
          onclick={() => navigate('results')}
        >
          Results
        </button>
        <ThemeToggle />
      </div>
    </nav>
  </header>

  <main class="mx-auto w-full max-w-page px-6">
    {#if currentPage === 'home'}
      <LandingPage
        onNavigate={navigate}
        {availableCountries}
        selectedCountry={countryConfig}
        onSelectCountry={selectCountry}
        allowedCostBasisMethods={allowedMethodsForCountry}
        selectedCostBasisMethod={costBasisMethod}
        onSelectCostBasisMethod={selectCostBasisMethod}
      />
    {:else if currentPage === 'import' && countryConfig}
      <ImportPage
        onImport={handleImport}
        onNavigate={navigate}
        priceAssetCount={new Set(priceSets.map((s) => s.asset)).size}
        neededCount={needed.length}
        {countryConfig}
        storedTransactionCount={transactions.length}
        onClearHistory={clearTransactions}
        {storage}
        {customImporters}
      />
    {:else if currentPage === 'results' && countryConfig}
      <ResultsPage {transactions} {countryConfig} costBasisMethod={effectiveCostBasisMethod} />
    {:else if currentPage === 'importers'}
      <ImportersPage
        configs={customImporters}
        repo={customImporterRepo}
        onConfigsChange={(next) => { customImporters = next; }}
      />
    {:else if currentPage === 'prices' && countryConfig}
      <PricesPage
        sets={priceSets}
        {needed}
        {transactions}
        currency={countryConfig.currency}
        onAdd={addPrices}
        onRemove={removePrices}
      />
    <!-- {:else if currentPage === 'test-results'}
      <TestResultsPage /> -->
    {/if}

    <CoinDisambiguator
      ambiguous={ambiguousCoins}
      onConfirm={handleDisambiguate}
      onClose={() => { pendingTransactions = []; ambiguousCoins = {}; }}
    />
  </main>

  <!-- Footer -->
  <footer class="mt-auto border-t border-border bg-surface">
    <div class="mx-auto flex max-w-page flex-wrap items-center justify-between gap-4 px-6 py-7 text-meta text-text-muted">
      <span>Kryptally</span>
      <div class="flex flex-wrap items-center gap-4">
        <UpdateButton />
        <span class="font-mono text-text-faint">v{version} · AGPL-3.0 licensed</span>
      </div>
    </div>
  </footer>
</div>