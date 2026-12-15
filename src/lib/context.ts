import { getContext, setContext } from 'svelte';
import type { ICryptoToFiatConverter, ICurrentPriceFetcher } from '$lib/types';

const CRYPTO_CONVERTER_KEY = Symbol('cryptoToFiatConverter');

export const setCryptoConverter = (converter: ICryptoToFiatConverter) =>
  setContext(CRYPTO_CONVERTER_KEY, converter);

export const getCryptoConverter = (): ICryptoToFiatConverter =>
  getContext(CRYPTO_CONVERTER_KEY);

const CURRENT_PRICE_FETCHER_KEY = Symbol('currentPriceFetcher');

export const setCurrentPriceFetcher = (fetcher: ICurrentPriceFetcher) =>
  setContext(CURRENT_PRICE_FETCHER_KEY, fetcher);

export const getCurrentPriceFetcher = (): ICurrentPriceFetcher =>
  getContext(CURRENT_PRICE_FETCHER_KEY);
