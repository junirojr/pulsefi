import { useState, useEffect, useCallback } from 'react';
import { DEFAULT_MONTHLY_BUDGET, STORAGE_KEYS } from '../domain/constants';

function loadInitialBudget() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.MONTHLY_BUDGET);
    if (raw === null) return DEFAULT_MONTHLY_BUDGET;
    if (raw === 'none' || raw === '0') return null;
    const parsed = parseFloat(raw);
    return !isNaN(parsed) && parsed > 0 ? parsed : DEFAULT_MONTHLY_BUDGET;
  } catch {
    return DEFAULT_MONTHLY_BUDGET;
  }
}

/**
 * Hook para gerenciar a meta de orçamento mensal (teto de gastos em R$).
 * Permite definir um valor positivo ou desativar (`null`).
 */
export function useMonthlyBudget() {
  const [monthlyBudget, setMonthlyBudget] = useState(loadInitialBudget);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.MONTHLY_BUDGET,
        monthlyBudget && monthlyBudget > 0 ? String(monthlyBudget) : 'none'
      );
    } catch (err) {
      console.error('Erro ao salvar orçamento mensal:', err);
    }
  }, [monthlyBudget]);

  const updateBudget = useCallback((nextValue) => {
    if (!nextValue || nextValue <= 0) {
      setMonthlyBudget(null);
      return null;
    }
    const rounded = Math.round(Number(nextValue) * 100) / 100;
    setMonthlyBudget(rounded);
    return rounded;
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
