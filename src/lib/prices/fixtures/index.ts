/**
 * Price files shaped like the three the Prices editor is designed around. Every date and price is
 * made up: only the layouts follow real exports.
 */

/** A Yahoo Finance export: Date, Open, High, Low, Close, Adj Close, Volume. */
export const YAHOO_CSV = [
  'Date,Open,High,Low,Close,Adj Close,Volume',
  '2021-02-03,30112.40,30990.12,29870.05,30501.77,30501.77,41255870112',
  '2021-02-04,30501.77,31204.66,30188.90,30877.31,30877.31,39112004561',
  '2021-02-05,30877.31,31001.48,30244.10,30650.09,30650.09,35900125588',
  '2021-02-06,30650.09,31560.00,30500.42,31402.18,31402.18,40017745120',
].join('\n');

/** A European export: semicolons, Dutch headers, DD/MM/YYYY dates, decimal commas and grouped volumes. */
export const EUROPEAN_CSV = [
  'Datum;Slot;Volume',
  '14/03/2022;0,0871;1.204.551',
  '15/03/2022;0,0893;998.120',
  '16/03/2022;;1.010.774',
  '17/03/2022;0,0902;1.388.002',
].join('\n');

/** The missing-prices list as Kryptally writes it, filled in by the user; one row still blank. */
export const FILLED_LIST_CSV = [
  'ticker,date,currency,price',
  'BTC,2020-06-11,EUR,8412.50',
  'BTC,2020-06-12,EUR,',
  'KAS,2020-06-11,EUR,0.0031',
].join('\n');
