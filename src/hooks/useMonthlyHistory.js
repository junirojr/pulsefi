import { useState, useEffect, useCallback } from 'react';
import { STORAGE_KEYS } from '../domain/constants';
import { formatMonthLabel } from '../domain/formatters';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from '../services/storageService';

const MAX_HISTORY_MONTHS = 18;

/**
 * Automatically snapshots monthly subscription totals and paused savings
 * so the user can track spend evolution and economies across past months.
 */
export function useMonthlyHistory({
  monthlyTotal,
  savedMonthly,
  activeCount,
  pausedCount,
}) {
  const [history, setHistory] = useState(loadInitialHistory);

  useEffect(() => {
    const hasAnySubscription = activeCount > 0 || pausedCount > 0;
    if (!hasAnySubscription) return;

    const now = new Date();
    const year = now.getFullYear();
    const monthIndex = now.getMonth();
    const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const label = formatMonthLabel(year, monthIndex);

    const nextSnapshot = {
      monthKey,
      label,
      monthlyTotal: Number(monthlyTotal.toFixed(2)),
      savedMonthly: Number(savedMonthly.toFixed(2)),
      activeCount,
      pausedCount,
    };

    setHistory((previousHistory) => {
      const updated = upsertMonthSnapshot(previousHistory, nextSnapshot);
      writeStorageJSON(STORAGE_KEYS.MONTHLY_HISTORY, updated);
      return updated;
    });
  }, [monthlyTotal, savedMonthly, activeCount, pausedCount]);

  const clearHistory = useCallback(() => {
    setHistory([]);
    removeStorageKey(STORAGE_KEYS.MONTHLY_HISTORY);
  }, []);

  return {
    history,
    clearHistory,
  };
}

function loadInitialHistory() {
  const stored = readStorageJSON(STORAGE_KEYS.MONTHLY_HISTORY, []);
  if (!Array.isArray(stored)) return [];
  return stored
    .filter((entry) => entry && typeof entry.monthKey === 'string')
    .sort((first, second) => first.monthKey.localeCompare(second.monthKey))
    .slice(-MAX_HISTORY_MONTHS);
}

function upsertMonthSnapshot(previousHistory, nextSnapshot) {
  const existingIndex = previousHistory.findIndex(
    (entry) => entry.monthKey === nextSnapshot.monthKey
  );

  if (existingIndex === -1) {
    return [...previousHistory, nextSnapshot]
      .sort((first, second) => first.monthKey.localeCompare(second.monthKey))
      .slice(-MAX_HISTORY_MONTHS);
  }

  const current = previousHistory[existingIndex];
  const isUnchanged =
    current.monthlyTotal === nextSnapshot.monthlyTotal &&
    current.savedMonthly === nextSnapshot.savedMonthly &&
    current.activeCount === nextSnapshot.activeCount &&
    current.pausedCount === nextSnapshot.pausedCount;
  if (isUnchanged) return previousHistory;

  const cloned = [...previousHistory];
  cloned[existingIndex] = nextSnapshot;
  return cloned;
}
