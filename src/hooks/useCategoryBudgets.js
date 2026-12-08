import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  calculateCategoryBudgetUsage,
  normalizeCategoryBudget,
} from '../domain/categoryBudgets';
import { generateClientUuid } from '../domain/monthlyCashflow';
import { canSyncCashflowToSupabase } from '../services/cashflowService';
import {
  clearLocalCategoryBudgets,
  deleteRemoteCategoryBudget,
  fetchRemoteCategoryBudgets,
  loadLocalCategoryBudgets,
  saveLocalCategoryBudgets,
  upsertRemoteCategoryBudget,
} from '../services/categoryBudgetsService';
import { trackSyncOperation } from '../services/syncStatusStore';

/**
 * Manages monthly spending ceilings per category with hybrid cloud persistence.
 */
export function useCategoryBudgets({
  session,
  cloudConfig,
  selectedMonth,
  transactions = [],
  payableBills = [],
}) {
  const [budgets, setBudgets] = useState(loadLocalCategoryBudgets);
  const activeUidRef = useRef(session?.uid || null);
  const hydratedUidRef = useRef(null);

  useEffect(() => {
    activeUidRef.current = session?.uid || null;
    if (!session) {
      hydratedUidRef.current = null;
    }
  }, [session]);

  useEffect(() => {
    saveLocalCategoryBudgets(budgets);
  }, [budgets]);

  useEffect(() => {
    if (!canSyncCashflowToSupabase(session, cloudConfig)) return;
    if (hydratedUidRef.current === session.uid) return;

    const requestedUid = session.uid;
    hydratedUidRef.current = requestedUid;

    fetchRemoteCategoryBudgets(session, cloudConfig)
      .then((remoteBudgets) => {
        if (!remoteBudgets || activeUidRef.current !== requestedUid) return;
        if (remoteBudgets.length > 0) {
          setBudgets(remoteBudgets);
          return;
        }
        const localBudgets = loadLocalCategoryBudgets();
        for (const item of localBudgets) {
          trackSyncOperation(
            `teto ${item.category}`,
            () => upsertRemoteCategoryBudget(item, session, cloudConfig),
            `budget_${item.id}`
          );
        }
      })
      .catch(() => {});
  }, [session, cloudConfig]);

  const usage = useMemo(
    () =>
      calculateCategoryBudgetUsage({
        budgets,
        transactions,
        payableBills,
        selectedMonth,
      }),
    [budgets, transactions, payableBills, selectedMonth]
  );

  const saveCategoryBudget = useCallback(
    (category, monthlyLimit) => {
      const existing = budgets.find((item) => item.category === category);
      const normalized = normalizeCategoryBudget({
        id: existing?.id || generateClientUuid(),
        category,
        monthlyLimit,
      });

      setBudgets((previous) => {
        const hasCategory = previous.some((item) => item.category === category);
        if (!hasCategory) {
          return [...previous, normalized];
        }
        return previous.map((item) => {
          if (item.category === category) return normalized;
          return item;
        });
      });

      trackSyncOperation(
        `teto ${normalized.category}`,
        () => upsertRemoteCategoryBudget(normalized, session, cloudConfig),
        `budget_${normalized.id}`
      );
      return normalized;
    },
    [budgets, session, cloudConfig]
  );

  const deleteCategoryBudget = useCallback(
    (budgetId) => {
      setBudgets((previous) => previous.filter((item) => item.id !== budgetId));
      trackSyncOperation(
        'remover teto',
        () => deleteRemoteCategoryBudget(budgetId, session, cloudConfig),
        `budget_del_${budgetId}`
      );
    },
    [session, cloudConfig]
  );

  const resetAllCategoryBudgets = useCallback(() => {
    setBudgets([]);
    clearLocalCategoryBudgets();
  }, []);

  return {
    budgets,
    usage,
    saveCategoryBudget,
    deleteCategoryBudget,
    resetAllCategoryBudgets,
  };
}
