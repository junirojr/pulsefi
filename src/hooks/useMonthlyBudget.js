import { useState, useEffect, useCallback } from 'react';
import { STORAGE_KEYS } from '../domain/constants';

/**
 * Manages monthly spending budget threshold (BRL).
 * Starts unset (`null`) until configured by the user.
 */
export function useMonthlyBudget() {
  const [monthlyBudget, setMonthlyBudget] = useState(loadInitialBudget);

  useEffect(() => {
    persistMonthlyBudget(monthlyBudget);
  }, [monthlyBudget]);

  const updateBudget = useCallback((nextBudgetValue) => {
    const isCleared = !nextBudgetValue || Number(nextBudgetValue) <= 0;
    if (isCleared) {
      setMonthlyBudget(null);
      return null;
    }

    const roundedBudget = Math.round(Number(nextBudgetValue) * 100) / 100;
    setMonthlyBudget(roundedBudget);
    return roundedBudget;
  }, []);

  const clearBudget = useCallback(() => {
    setMonthlyBudget(null);
  }, []);

  return {
    monthlyBudget,
    updateBudget,
    clearBudget,
  };
}

function loadInitialBudget() {
  try {
    const storedRaw = localStorage.getItem(STORAGE_KEYS.MONTHLY_BUDGET);
    if (storedRaw === null || storedRaw === 'none' || storedRaw === '0') {
      return null;
    }

    const parsedBudget = parseFloat(storedRaw);
    const isPositiveNumber = !isNaN(parsedBudget) && parsedBudget > 0;
    if (isPositiveNumber) return parsedBudget;

    return null;
  } catch {
    return null;
  }
}

function persistMonthlyBudget(monthlyBudget) {
  try {
    const serialized = serializeBudget(monthlyBudget);
    localStorage.setItem(STORAGE_KEYS.MONTHLY_BUDGET, serialized);
  } catch (storageError) {
    console.error('Failed to persist monthly budget:', storageError);
  }
}

function serializeBudget(monthlyBudget) {
  const isPositive = Boolean(monthlyBudget) && monthlyBudget > 0;
  if (isPositive) return String(monthlyBudget);
  return 'none';
}
