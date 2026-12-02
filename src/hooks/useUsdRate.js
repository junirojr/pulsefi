import { useState, useEffect, useCallback } from 'react';
import { DEFAULT_USD_RATE, STORAGE_KEYS } from '../domain/constants';
import { fetchLiveUsdToBrlRate } from '../services/exchangeRateService';
import { readStorageNumber, writeStorageNumber } from '../services/storageService';

/**
 * Manages USD -> BRL exchange rate state, local persistence, and online refresh.
 */
export function useUsdRate() {
  const [usdRate, setUsdRate] = useState(() =>
    readStorageNumber(STORAGE_KEYS.USD_RATE, DEFAULT_USD_RATE)
  );
  const [isFetching, setIsFetching] = useState(false);

  useEffect(() => {
    writeStorageNumber(STORAGE_KEYS.USD_RATE, usdRate);
  }, [usdRate]);

  const refreshOnline = useCallback(async () => {
    setIsFetching(true);
    try {
      const liveRate = await fetchLiveUsdToBrlRate();
      setUsdRate(liveRate);
      return liveRate;
    } finally {
      setIsFetching(false);
    }
  }, []);

  const resetRate = useCallback(() => {
    setUsdRate(DEFAULT_USD_RATE);
  }, []);

  return {
    usdRate,
    setUsdRate,
    isFetching,
    refreshOnline,
    resetRate,
  };
}
