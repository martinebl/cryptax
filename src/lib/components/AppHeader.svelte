<script lang="ts">
  import { tick } from 'svelte';
  import Icon from '$lib/components/common/Icon.svelte';
  import ThemeToggle from '$lib/components/common/ThemeToggle.svelte';
  import { PAGE_GUTTER } from '$lib/components/common/styles';

  interface Props {
    currentPage: string;
    /** Import, Prices and Results need a country first. */
    hasCountry: boolean;
    onNavigate: (page: string) => void;
    /** Whether the phone menu is open; the page behind it should be inert while it is. */
    menuOpen?: boolean;
  }

  let { currentPage, hasCountry, onNavigate, menuOpen = $bindable(false) }: Props = $props();

  const PAGES: { page: string; label: string; hint?: string; needsCountry?: boolean }[] = [
    { page: 'home', label: 'Home' },
    { page: 'import', label: 'Import', needsCountry: true },
    { page: 'importers', label: 'Importers', hint: 'Custom CSV formats' },
    { page: 'prices', label: 'Prices', hint: 'Your own daily prices', needsCountry: true },
    { page: 'results', label: 'Results', needsCountry: true },
  ];

  const MENU_ID = 'main-menu';

  const currentLabel = $derived(PAGES.find((p) => p.page === currentPage)?.label ?? '');

  let menuButton = $state<HTMLButtonElement | null>(null);
  let panel = $state<HTMLElement | null>(null);

  const open = async () => {
    menuOpen = true;
    await tick();
    panel?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
  };

  const close = (returnFocus: boolean) => {
    menuOpen = false;
    if (returnFocus) menuButton?.focus();
  };

  const go = (page: string) => {
    close(false);
    onNavigate(page);
  };

  const onWindowKeydown = (e: KeyboardEvent) => {
    if (menuOpen && e.key === 'Escape') close(true);
  };

  // The menu only exists below `sm`; widening the window past it closes the menu so the page isn't left inert.
  const onWindowResize = () => {
    if (menuOpen && window.matchMedia('(min-width: 40rem)').matches) close(false);
  };

  const isDisabled = (p: (typeof PAGES)[number]) => !!p.needsCountry && !hasCountry;

  const inlineItemClass = (p: (typeof PAGES)[number]) =>
    `border-none bg-transparent transition-colors ${
      isDisabled(p) ? 'cursor-not-allowed opacity-40' : 'cursor-pointer hover:text-text-heading'
    } ${currentPage === p.page ? 'font-semibold text-accent' : 'text-text-muted'}`;

  const menuItemClass = (p: (typeof PAGES)[number]) =>
    `flex h-12 w-full items-center justify-between gap-3 border-0 border-l-3 px-4 text-left text-base transition-colors ${
      currentPage === p.page ? 'border-accent bg-accent-bg font-semibold text-accent' : 'border-transparent text-text-heading'
    } ${isDisabled(p) ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'}`;
</script>

<svelte:window onkeydown={onWindowKeydown} onresize={onWindowResize} />

<header class="relative z-30 border-b border-border bg-surface max-sm:sticky max-sm:top-0">
  <nav aria-label="Main" class="mx-auto flex h-14 max-w-page items-center gap-3 sm:h-16 sm:justify-between {PAGE_GUTTER}">
    <button
      class="flex shrink-0 cursor-pointer items-center gap-2.5 border-none bg-transparent p-0"
      onclick={() => go('home')}
    >
      <span class="flex size-7.5 items-center justify-center rounded-full bg-text-heading text-nav font-bold text-accent">K</span>
      <span class="text-[19px] font-bold tracking-tight text-text-heading">Kryptally</span>
    </button>

    <!-- Phone: where you are, and the menu button -->
    <span class="h-5 w-px shrink-0 bg-border sm:hidden" aria-hidden="true"></span>
    <span class="min-w-0 flex-1 truncate text-sm text-text-muted sm:hidden">{currentLabel}</span>
    <button
      bind:this={menuButton}
      type="button"
      class="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-lg border-none px-3 text-sm font-medium text-text-heading transition-colors sm:hidden
        {menuOpen ? 'bg-bg-card' : 'bg-transparent'}"
      aria-expanded={menuOpen}
      aria-controls={MENU_ID}
      onclick={() => (menuOpen ? close(true) : open())}
    >
      <Icon name={menuOpen ? 'x' : 'menu'} class="size-5" />
      {menuOpen ? 'Close' : 'Menu'}
    </button>

    <!-- From sm: the pages inline -->
    <div class="hidden items-center gap-4.5 text-nav sm:flex md:gap-7">
      {#each PAGES as p (p.page)}
        <button
          class={inlineItemClass(p)}
          disabled={isDisabled(p)}
          aria-current={currentPage === p.page ? 'page' : undefined}
          onclick={() => go(p.page)}
        >
          {p.label}
        </button>
      {/each}
      <ThemeToggle />
    </div>

    {#if menuOpen}
      <div
        bind:this={panel}
        id={MENU_ID}
        class="absolute inset-x-0 top-full border-b border-border bg-surface shadow-lg transition duration-150 starting:-translate-y-1 starting:opacity-0 motion-reduce:transition-none sm:hidden"
      >
        <ul class="py-2">
          {#each PAGES as p (p.page)}
            <li>
              <button
                class={menuItemClass(p)}
                disabled={isDisabled(p)}
                aria-current={currentPage === p.page ? 'page' : undefined}
                onclick={() => go(p.page)}
              >
                {p.label}
                {#if p.hint}<span class="text-sm font-normal text-text-faint">{p.hint}</span>{/if}
              </button>
            </li>
          {/each}
        </ul>
        <div class="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-text-muted">
          Theme
          <ThemeToggle />
        </div>
      </div>
    {/if}
  </nav>
</header>

{#if menuOpen}
  <!-- Dims the page under the menu; tapping it closes the menu. Mouse/touch only: Escape and the
       Close button do the same for keyboards and screen readers, so it stays out of the accessibility tree. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div
    aria-hidden="true"
    class="fixed inset-0 z-20 bg-overlay transition-opacity duration-150 starting:opacity-0 motion-reduce:transition-none sm:hidden"
    onclick={() => close(false)}
  ></div>
{/if}
