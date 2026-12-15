import { test, expect, type Page } from '@playwright/test';

/**
 * Every page must fit a 360px-wide phone screen, and a 768px tablet, without
 * the page itself scrolling sideways. Wide tables may scroll inside their own box.
 */

const PHONE = { width: 360, height: 780 };
const WIDTHS = [360, 640, 768];

const LEDGER_CSV = [
  'Operation Date,Status,Currency Ticker,Operation Type,Operation Amount,Operation Fees,Operation Hash,Account Name,Account xpub,Countervalue Ticker,Countervalue at Operation Date',
  '2022-08-17T13:22:00.000Z,Confirmed,BTC,IN,0.21,0.0001,f3a9c0e7d1b24c58a6e2d9b7c4f10e83a5d6b9c2e7f4a1d8,Ledger,BtcPub,USD,4120,4120',
].join('\n');

// Binance date format: YY-MM-DD HH:mm:ss. Amounts and dates are made up.
const BINANCE_CSV = [
  'User ID,Time,Account,Operation,Coin,Change,Remark',
  '111,20-03-11 09:14:00,Spot,Buy,BTC,0.37,',
  '111,21-07-02 16:40:00,Spot,Buy,ETH,2.8,',
  '111,22-10-19 11:05:00,Spot,Sell,BTC,-0.12,',
  '111,23-05-27 08:30:00,Spot,Staking Rewards,ETH,0.041,',
].join('\n');

// Daily prices with made-up values.
const PRICE_FILE = [
  'Date,Open,High,Low,Close,Adj Close,Volume',
  '2022-08-16,4093.5,4150.2,4071.8,4118.6,4118.6,51230',
  '2022-08-17,4118.6,4162.9,4087.3,4120.0,4120.0,48870',
].join('\n');

const IMPORTER_SAMPLE = [
  'Executed At;Side;Coin;Qty;Total',
  '2021-04-08T07:12:51Z;BUY;BTC;0.0533;6120.40',
  '2022-09-30T21:48:09Z;SELL;BTC;0.0210;2874.95',
].join('\n');

/** Elements reaching past the right edge of the screen, for a readable failure message. */
const overflowing = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1)
      // Content scrolled inside its own box is fine; only report what widens the page.
      .filter((e) => !e.parentElement?.closest('.overflow-x-auto'))
      .slice(0, 10)
      .map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} → ${Math.round(e.getBoundingClientRect().right)}px`),
  );

const expectNoSidewaysScroll = async (page: Page, state: string) => {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth, `${state} scrolls sideways; widest: ${(await overflowing(page)).join(', ')}`).toBeLessThanOrEqual(innerWidth);
};

/** Navigate through the header, opening the phone menu if there is one. */
const goTo = async (page: Page, name: string) => {
  const menu = page.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole('navigation').getByRole('button', { name: new RegExp(`^${name}(\\s|$)`) }).click();
};

const mockPrices = async (page: Page) => {
  await page.route(/api\.frankfurter\.(app|dev)/, (route) => route.abort());
  await page.route('**/api.coingecko.com/**', (route) => {
    const url = route.request().url();
    const body = url.includes('/simple/price')
      ? { bitcoin: { dkk: 412000 }, ethereum: { dkk: 21500 } }
      : url.includes('/history')
        ? { market_data: { current_price: { dkk: 98000 } } }
        : [];
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  });
};

for (const width of WIDTHS) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 780 } });

    test(`home, import, importers and prices fit ${width}px`, async ({ page }) => {
      await page.route(/api\.coingecko\.com|api\.frankfurter\.(app|dev)/, (route) => route.abort());
      await page.goto('/');
      await expectNoSidewaysScroll(page, 'Home');

      await page.locator('select').first().selectOption('DK');
      await expectNoSidewaysScroll(page, 'Home with a country');

      await page.getByRole('button', { name: 'Get started' }).click();
      await expectNoSidewaysScroll(page, 'Import (CSV)');
      await page.locator('#csv-input').setInputFiles({ name: 'ledger.csv', mimeType: 'text/csv', buffer: Buffer.from(LEDGER_CSV) });
      await expect(page.locator('#importer-select')).toHaveValue('Ledger');
      await expectNoSidewaysScroll(page, 'Import with a Ledger file and its options');
      await page.getByRole('button', { name: 'Live exchange' }).click();
      await expectNoSidewaysScroll(page, 'Import (Live exchange)');

      await goTo(page, 'Importers');
      await expectNoSidewaysScroll(page, 'Importers list');
      await page.getByRole('button', { name: 'New importer' }).click();
      await expectNoSidewaysScroll(page, 'Importer editor without a sample');
      await page.getByLabel('Sample file').setInputFiles({ name: 'a-rather-long-sample-file-name-from-an-exchange.csv', mimeType: 'text/csv', buffer: Buffer.from(IMPORTER_SAMPLE) });
      await page.getByRole('button', { name: /^Use all \d+ suggestions$/ }).click();
      await expectNoSidewaysScroll(page, 'Importer editor with a sample');

      await goTo(page, 'Prices');
      await expectNoSidewaysScroll(page, 'Prices overview with a price still needed');
      await page.getByRole('button', { name: 'Add price file' }).click();
      await expectNoSidewaysScroll(page, 'Price editor without a file');
      await page.getByLabel('Price file').setInputFiles({ name: 'a-rather-long-price-file-name-BTC-DKK.csv', mimeType: 'text/csv', buffer: Buffer.from(PRICE_FILE) });
      await expectNoSidewaysScroll(page, 'Price editor with a file');
    });

    test(`results fit ${width}px`, async ({ page }) => {
      // Skip the rate-limit sleeps between price lookups.
      await page.addInitScript(() => {
        const orig = window.setTimeout;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (window as any).setTimeout = (fn: TimerHandler, delay?: number, ...args: unknown[]) =>
          orig(fn, delay !== undefined && delay > 1000 ? 0 : delay, ...args);
      });
      await mockPrices(page);

      await page.goto('/');
      await page.locator('select').first().selectOption('DK');
      await page.getByRole('button', { name: 'Get started' }).click();
      await page.locator('#csv-input').setInputFiles({ name: 'binance.csv', mimeType: 'text/csv', buffer: Buffer.from(BINANCE_CSV) });
      await page.getByRole('main').getByRole('button', { name: 'Import', exact: true }).click();
      await expect(page.getByRole('button', { name: /view results/i })).toBeVisible({ timeout: 30000 });
      await expectNoSidewaysScroll(page, 'Import finished');
      await page.getByRole('button', { name: /view results/i }).click();

      await expect(page.getByRole('heading', { name: 'All Activity' })).toBeVisible({ timeout: 10000 });
      await expectNoSidewaysScroll(page, 'Results');

      // A table row from `sm` up, a two-line button below it.
      await page.locator('[aria-expanded]').filter({ hasText: 'Disposal' }).filter({ visible: true }).first().click();
      await expectNoSidewaysScroll(page, 'Results with a tax event expanded');

      await page.getByRole('button', { name: 'Simulate Full Sell' }).click();
      await expect(page.getByText('Simulated Tax Outcome')).toBeVisible();
      await expectNoSidewaysScroll(page, 'Results with the simulation open');

      // A dropdown on phones, a row of year buttons from `sm` up.
      const yearSelect = page.getByRole('combobox', { name: 'Tax year' });
      if (await yearSelect.isVisible()) await yearSelect.selectOption('2022');
      else await page.getByRole('button', { name: '2022', exact: true }).click();
      await expect(page.getByText('DKK · FIFO method · 4 transactions · 2022')).toBeVisible();
      await expectNoSidewaysScroll(page, 'Results for one year');
    });
  });
}

test.describe('phone menu', () => {
  test.use({ viewport: PHONE });

  test('the phone menu opens, shows the current page and closes', async ({ page }) => {
    await page.goto('/');
    const menuButton = page.getByRole('button', { name: 'Menu' });
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    await menuButton.click();
    const close = page.getByRole('button', { name: 'Close' });
    await expect(close).toHaveAttribute('aria-expanded', 'true');
    const nav = page.getByRole('navigation');
    await expect(nav.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('button', { name: 'Home' })).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await expect(menuButton).toBeFocused();

    await goTo(page, 'Importers');
    await expect(page.getByRole('heading', { name: 'CSV importers' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Menu' })).toHaveAttribute('aria-expanded', 'false');
  });
});
