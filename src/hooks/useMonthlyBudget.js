import { useState, useEffect, useCallback } from 'react';
import { DEFAULT_MONTHLY_BUDGET, STORAGE_KEYS } from '../domain/constants';

/**
 * Manages monthly spending budget threshold (BRL) with optional disable (`null`).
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

  const resetBudget = useCallback(() => {
    setMonthlyBudget(DEFAULT_MONTHLY_BUDGET);
  }, []);

  return {
    monthlyBudget,
    updateBudget,
    resetBudget,
  };
}

function loadInitialBudget() {
  try {
    const storedRaw = localStorage.getItem(STORAGE_KEYS.MONTHLY_BUDGET);
    if (storedRaw === null) return DEFAULT_MONTHLY_BUDGET;

    const isExplicitlyCleared = storedRaw === 'none' || storedRaw === '0';
    if (isExplicitlyCleared) return null;

    const parsedBudget = parseFloat(storedRaw);
    const isPositiveNumber = !isNaN(parsedBudget) && parsedBudget > 0;
    if (isPositiveNumber) return parsedBudget;

    return DEFAULT_MONTHLY_BUDGET;
  } catch {
    return DEFAULT_MONTHLY_BUDGET;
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
