<script lang="ts">
  import type { CustomImporterConfig, Transaction } from '$lib/types';
  import type { CostBasisMethod, CountryConfig } from '$lib/types/tax-rules';
  import { setCryptoConverter, setCurrentPriceFetcher, setPersistPriceEntry } from '$lib/context';
  import { createCoinGeckoCryptoToFiatConverter, preflightResolve, setUserResolutions, type CoinListEntry } from '$lib/converters/coingecko';
  import { createCsvCryptoToFiatConverter, loadCsvPrices } from '$lib/converters/csv-prices';
  import { createLayeredCryptoToFiatConverter } from '$lib/converters/layered';
  import { createFrankfurterFiatConverter } from '$lib/converters/frankfurter';
  import { createCoinGeckoCurrentPriceFetcher } from '$lib/converters/current-prices';
  import LandingPage from '$lib/components/LandingPage.svelte'
  import ImportPage from '$lib/components/ImportPage.svelte'
  import ResultsPage from '$lib/components/ResultsPage.svelte'
  import ImportersPage from '$lib/components/importers/ImportersPage.svelte'
  import TestResultsPage from '$lib/components/TestResultsPage.svelte'
  import CoinDisambiguator from '$lib/components/CoinDisambiguator.svelte'
  import AppHeader from '$lib/components/AppHeader.svelte'
  import { PAGE_GUTTER } from '$lib/components/common/styles'
  import UpdateButton from '$lib/components/common/UpdateButton.svelte'
  import { availableCountries, findCountry, allowedCostBasisMethods } from '$lib/rules';
  import { createCustomImporterRepository, createIndexedDBStorage, createPriceRepository, createTransactionRepository } from '$lib/storage';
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

  const priceRepo = createPriceRepository(storage);

  let pricesByAsset = $state(loadCsvPrices());

  // Merge user-uploaded prices (stored) over bundled defaults
  priceRepo.mergeInto(pricesByAsset).catch((e) => console.error('Failed to load stored prices', e));

  setPersistPriceEntry(priceRepo.save);

  setCryptoConverter(createLayeredCryptoToFiatConverter([
    createCsvCryptoToFiatConverter(pricesByAsset, createFrankfurterFiatConverter()),
    createCoinGeckoCryptoToFiatConverter(),
  ]));

  // Batched current-price lookup for "value today" / unrealized figures.
  setCurrentPriceFetcher(createCoinGeckoCurrentPriceFetcher(createFrankfurterFiatConverter()));

  let currentPage = $state('home');
  let menuOpen = $state(false);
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

  const clearTransactions = () => {
    const ok = confirm('This will remove all imported transactions stored in your browser. Continue?');
    if (!ok) return;
    transactions = [];
    txRepo.clear().catch((e) => console.error('Failed to clear stored transactions', e));
  };
</script>

<div class="flex min-h-svh flex-col">
  <AppHeader {currentPage} hasCountry={!!countryConfig} onNavigate={navigate} bind:menuOpen />

  <main class="mx-auto w-full max-w-page {PAGE_GUTTER}" inert={menuOpen}>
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
        {pricesByAsset}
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
  <footer class="mt-auto border-t border-border bg-surface" inert={menuOpen}>
    <div class="mx-auto flex max-w-page flex-col items-start gap-4 py-7 text-meta text-text-muted sm:flex-row sm:flex-wrap sm:items-center sm:justify-between {PAGE_GUTTER}">
      <span>Kryptally</span>
      <div class="flex flex-wrap items-center gap-4">
        <UpdateButton />
        <span class="font-mono text-text-faint">v{version} · AGPL-3.0 licensed</span>
      </div>
    </div>
  </footer>
</div>