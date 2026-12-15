import { test, expect, type Page } from '@playwright/test';

/**
 * End-to-end coverage for the Prices page: an imported transaction with no price is listed as
 * still needed, a price file fills it, and the transaction is priced from it.
 *
 * Price APIs are aborted, so every price here comes from the user's own file. All dates and
 * amounts are made up.
 */

const LEDGER_HEADER =
  'Operation Date,Status,Currency Ticker,Operation Type,Operation Amount,Operation Fees,Operation Hash,Account Name,Account xpub,Countervalue Ticker,Countervalue at Operation Date';
// No countervalue, so the import has to look the price up, and can't.
const LEDGER_ROW = '2019-04-17T10:00:00.000Z,Confirmed,BTC,IN,0.25,0.0001,f00d42,Ledger,BtcPub,,';

const YAHOO_CSV = [
  'Date,Open,High,Low,Close,Adj Close,Volume',
  '2019-04-16,34012.50,34400.10,33800.00,34210.75,34210.75,1201445',
  '2019-04-17,34210.75,35010.00,34100.20,34877.40,34877.40,1334870',
  '2019-04-18,34877.40,35120.33,34600.00,34990.05,34990.05,998112',
].join('\n');

const EUROPEAN_CSV = ['Datum;Slot;Volume', '14/03/2022;0,0871;1.204.551', '15/03/2022;0,0893;998.120'].join('\n');

const file = (name: string, text: string) => ({ name, mimeType: 'text/csv', buffer: Buffer.from(text) });

const nav = (page: Page) => page.locator('header nav');

const start = async (page: Page) => {
  await page.route(/api\.coingecko\.com|api\.frankfurter\.(app|dev)/, (route) => route.abort());
  await page.goto('/');
  await page.locator('select').first().selectOption('DK');
  await page.getByRole('button', { name: 'Get started' }).click();
  await expect(page.getByRole('heading', { name: 'Import transactions' })).toBeVisible();
};

test('a price file fills a price still needed and prices the transaction', async ({ page }) => {
  await start(page);

  // ── 1. Import a transaction no price can be found for ─────────────────
  await page.locator('#csv-input').setInputFiles(file('ledger.csv', [LEDGER_HEADER, LEDGER_ROW].join('\n')));
  await expect(page.locator('#importer-select')).toHaveValue('Ledger');
  await page.getByRole('main').getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByText(/Parsed 1 transaction/)).toBeVisible({ timeout: 15000 });

  const sidebar = page.getByRole('heading', { name: 'Price data' }).locator('..');
  await expect(sidebar.getByText('Prices still needed')).toBeVisible();
  await expect(sidebar.locator('dd').nth(1)).toHaveText('1');
  await sidebar.getByRole('button', { name: 'Manage price data →' }).click();

  // ── 2. The overview lists it ──────────────────────────────────────────
  await expect(page.getByRole('heading', { name: 'Price data', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: '1 price still needed' })).toBeVisible();
  const needed = page.getByRole('list', { name: 'Prices still needed' });
  await expect(needed.getByRole('listitem')).toHaveText(/BTC\s*17 Apr 2019\s*1 transaction\s*1 day/);

  // ── 3. Add a Yahoo export: everything is recognised ───────────────────
  await page.getByRole('button', { name: 'Add price file' }).click();
  await expect(page.getByRole('heading', { name: 'Add price data' })).toBeVisible();
  await page.getByLabel('Price file').setInputFiles(file('BTC-DKK.csv', YAHOO_CSV));

  const role = (column: string) => page.getByRole('combobox', { name: `Role of ${column}` });
  await expect(role('Date')).toHaveValue('date');
  await expect(role('Close')).toHaveValue('price');
  await expect(role('Adj Close')).toHaveValue('');
  await expect(page.getByText('Same as Close here')).toBeVisible();
  await expect(page.getByText('Ready to add. Every row reads correctly.')).toBeVisible();
  await expect(page.getByText('3 prices · 16 Apr 2019 → 18 Apr 2019')).toBeVisible();

  const preview = page.getByRole('table', { name: 'First rows as read' });
  await expect(preview.getByRole('row').nth(1).getByRole('cell')).toHaveText(['2', '16 Apr 2019', 'BTC', '34,210.75 DKK']);
  await expect(page.getByText('Fills the BTC price that is still needed.')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Also price 1 imported transaction/ })).toBeChecked();

  await page.getByRole('button', { name: 'Add 3 prices' }).click();

  // ── 4. Back on the overview: priced, and nothing is missing ───────────
  await expect(page.getByText('Added 3 BTC prices in DKK and priced 1 transaction that had no value.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Every transaction has a price' })).toBeVisible();
  await expect(page.getByText('From BTC-DKK.csv')).toBeVisible();

  // ── 5. Survives a reload, then removed ────────────────────────────────
  await page.reload();
  await nav(page).getByRole('button', { name: 'Prices' }).click();
  await expect(page.getByText('From BTC-DKK.csv')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Every transaction has a price' })).toBeVisible();

  await page.getByRole('button', { name: 'Remove BTC prices in DKK' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByText('This removes 3 days of BTC prices in DKK from this device.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Remove prices' }).click();
  await expect(page.getByText('None yet.')).toBeVisible();
});

test('a European file needs its suggested price column and a currency', async ({ page }) => {
  await start(page);
  await nav(page).getByRole('button', { name: 'Prices' }).click();
  await page.getByRole('button', { name: 'Add price file' }).click();
  await page.getByLabel('Price file').setInputFiles(file('kas-koers.csv', EUROPEAN_CSV));

  await expect(page.getByText('Picked for you:')).toContainText('DD/MM/YYYY is the only date format that reads every value in Datum');
  await expect(page.getByText('Detected: values like 0,0871 use a decimal comma.')).toBeVisible();
  await expect(page.getByText('To finish · 2 of 4 done')).toBeVisible();

  // Adding first shows what is missing.
  await page.getByRole('button', { name: 'Add prices' }).click();
  await expect(page.getByText('“Slot” looks like it: use the suggestion in its row.').first()).toBeVisible();

  await page.getByRole('button', { name: 'Use Price as the role of Slot (suggested)' }).click();
  await page.getByRole('radiogroup', { name: 'Currency' }).getByRole('radio', { name: 'Same for every row' }).click();
  await page.getByRole('textbox', { name: 'Currency for every row' }).fill('eur');

  await expect(page.getByText('2 prices · 14 Mar 2022 → 15 Mar 2022')).toBeVisible();
  const preview = page.getByRole('table', { name: 'First rows as read' });
  await expect(preview.getByRole('row').nth(1).getByRole('cell')).toHaveText(['2', '14 Mar 2022', 'KAS', '0.0871 EUR']);

  await page.getByRole('button', { name: 'Add 2 prices' }).click();
  await expect(page.getByText('Added 2 KAS prices in EUR.')).toBeVisible();
});
