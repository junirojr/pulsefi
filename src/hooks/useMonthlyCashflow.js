import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  calculateMonthlySurplus,
  cloneRecurringItemsForMonth,
  filterBillsByMonth,
  filterIncomesByMonth,
  generateClientUuid,
  getCurrentMonthKey,
  normalizeExpectedIncome,
  normalizePayableBill,
  shiftMonthKey,
} from '../domain/monthlyCashflow';
import {
  canSyncCashflowToSupabase,
  clearLocalCashflow,
  deleteRemoteBill,
  deleteRemoteIncome,
  fetchRemoteCashflow,
  loadLocalBills,
  loadLocalIncomes,
  saveLocalBills,
  saveLocalIncomes,
  upsertRemoteBill,
  upsertRemoteIncome,
} from '../services/cashflowService';

/**
 * Manages Wave 1 monthly cashflow state (ExpectedIncomes + PayableBills),
 * month selection, optimistic 1-click toggles, recurring cloning, and Supabase sync.
 */
export function useMonthlyCashflow({
  subscriptions,
  transactions = [],
  debtInstallments = [],
  debts = [],
  usdRate,
  session,
  cloudConfig,
}) {
  const [selectedMonth, setSelectedMonth] = useState(() => getCurrentMonthKey());
  const [expectedIncomes, setExpectedIncomes] = useState(loadLocalIncomes);
  const [payableBills, setPayableBills] = useState(loadLocalBills);
  const [isSyncingCashflow, setIsSyncingCashflow] = useState(false);

  const activeUidRef = useRef(session?.uid || null);
  const hydratedUidRef = useRef(null);

  useEffect(() => {
    activeUidRef.current = session?.uid || null;
    if (!session) {
      hydratedUidRef.current = null;
    }
  }, [session]);

  useEffect(() => {
    saveLocalIncomes(expectedIncomes);
  }, [expectedIncomes]);

  useEffect(() => {
    saveLocalBills(payableBills);
  }, [payableBills]);

  useEffect(() => {
    if (!canSyncCashflowToSupabase(session, cloudConfig)) return;
    if (hydratedUidRef.current === session.uid) return;

    const requestedUid = session.uid;
    hydratedUidRef.current = requestedUid;
    setIsSyncingCashflow(true);

    fetchRemoteCashflow(session, cloudConfig)
      .then((remoteData) => {
        if (!remoteData || activeUidRef.current !== requestedUid) return;
        const hasRemoteRecords =
          remoteData.expectedIncomes.length > 0 ||
          remoteData.payableBills.length > 0;

        if (hasRemoteRecords) {
          setExpectedIncomes(remoteData.expectedIncomes);
          setPayableBills(remoteData.payableBills);
          return;
        }

        // First-time cloud link: push any guest-created incomes/bills up to Supabase
        const localIncomes = loadLocalIncomes();
        const localBills = loadLocalBills();
        for (const income of localIncomes) {
          upsertRemoteIncome(income, session, cloudConfig).catch(() => {});
        }
        for (const bill of localBills) {
          upsertRemoteBill(bill, session, cloudConfig).catch(() => {});
        }
      })
      .catch(() => {})
      .finally(() => {
        if (activeUidRef.current === requestedUid) {
          setIsSyncingCashflow(false);
        }
      });
  }, [session, cloudConfig]);

  const monthIncomes = useMemo(
    () => filterIncomesByMonth(expectedIncomes, selectedMonth),
    [expectedIncomes, selectedMonth]
  );

  const monthBills = useMemo(
    () => filterBillsByMonth(payableBills, selectedMonth),
    [payableBills, selectedMonth]
  );

  const surplusSummary = useMemo(
    () =>
      calculateMonthlySurplus({
        expectedIncomes,
        payableBills,
        subscriptions,
        transactions,
        debtInstallments,
        debts,
        targetMonth: selectedMonth,
        usdRate,
      }),
    [
      expectedIncomes,
      payableBills,
      subscriptions,
      transactions,
      debtInstallments,
      debts,
      selectedMonth,
      usdRate,
    ]
  );

  const previousMonthKey = useMemo(
    () => shiftMonthKey(selectedMonth, -1),
    [selectedMonth]
  );

  const previousMonthRecurringCount = useMemo(() => {
    const prevIncomes = filterIncomesByMonth(
      expectedIncomes,
      previousMonthKey
    ).filter((income) => income.isRecurring);
    const prevBills = filterBillsByMonth(payableBills, previousMonthKey).filter(
      (bill) => bill.isRecurring
    );
    return prevIncomes.length + prevBills.length;
  }, [expectedIncomes, payableBills, previousMonthKey]);

  const saveIncome = useCallback(
    (incomeDraft, existingId = null) => {
      const normalized = normalizeExpectedIncome({
        ...incomeDraft,
        id: existingId || generateClientUuid(),
      });

      setExpectedIncomes((previous) =>
        upsertById(previous, normalized, existingId)
      );
      upsertRemoteIncome(normalized, session, cloudConfig).catch(() => {});
      return normalized;
    },
    [session, cloudConfig]
  );

  const deleteIncome = useCallback(
    (incomeId) => {
      setExpectedIncomes((previous) =>
        previous.filter((entry) => entry.id !== incomeId)
      );
      deleteRemoteIncome(incomeId, session, cloudConfig).catch(() => {});
    },
    [session, cloudConfig]
  );

  const toggleIncomeReceived = useCallback(
    (income) => {
      const nextStatus = resolveToggledIncomeStatus(income.status);
      const updated = normalizeExpectedIncome({ ...income, status: nextStatus });

      setExpectedIncomes((previous) =>
        upsertById(previous, updated, income.id)
      );
      upsertRemoteIncome(updated, session, cloudConfig).catch(() => {});
      return nextStatus;
    },
    [session, cloudConfig]
  );

  const saveBill = useCallback(
    (billDraft, existingId = null) => {
      const normalized = normalizePayableBill({
        ...billDraft,
        id: existingId || generateClientUuid(),
      });

      setPayableBills((previous) =>
        upsertById(previous, normalized, existingId)
      );
      upsertRemoteBill(normalized, session, cloudConfig).catch(() => {});
      return normalized;
    },
    [session, cloudConfig]
  );

  const deleteBill = useCallback(
    (billId) => {
      setPayableBills((previous) =>
        previous.filter((entry) => entry.id !== billId)
      );
      deleteRemoteBill(billId, session, cloudConfig).catch(() => {});
    },
    [session, cloudConfig]
  );

  const toggleBillPaid = useCallback(
    (bill) => {
      const nextStatus = resolveToggledBillStatus(bill.status);
      const updated = normalizePayableBill({ ...bill, status: nextStatus });

      setPayableBills((previous) => upsertById(previous, updated, bill.id));
      upsertRemoteBill(updated, session, cloudConfig).catch(() => {});
      return nextStatus;
    },
    [session, cloudConfig]
  );

  const repeatRecurringFromPreviousMonth = useCallback(() => {
    const { clonedIncomes, clonedBills } = cloneRecurringItemsForMonth({
      expectedIncomes,
      payableBills,
      sourceMonth: previousMonthKey,
      targetMonth: selectedMonth,
    });

    const totalCloned = clonedIncomes.length + clonedBills.length;
    if (totalCloned === 0) return 0;

    if (clonedIncomes.length > 0) {
      setExpectedIncomes((previous) => [...previous, ...clonedIncomes]);
      for (const income of clonedIncomes) {
        upsertRemoteIncome(income, session, cloudConfig).catch(() => {});
      }
    }

    if (clonedBills.length > 0) {
      setPayableBills((previous) => [...previous, ...clonedBills]);
      for (const bill of clonedBills) {
        upsertRemoteBill(bill, session, cloudConfig).catch(() => {});
      }
    }

    return totalCloned;
  }, [
    expectedIncomes,
    payableBills,
    previousMonthKey,
    selectedMonth,
    session,
    cloudConfig,
  ]);

  const clearCashflowState = useCallback(() => {
    setExpectedIncomes([]);
    setPayableBills([]);
    setSelectedMonth(getCurrentMonthKey());
    hydratedUidRef.current = null;
    clearLocalCashflow();
  }, []);

  const stepMonth = useCallback((deltaMonths) => {
    setSelectedMonth((previous) => shiftMonthKey(previous, deltaMonths));
  }, []);

  return {
    selectedMonth,
    setSelectedMonth,
    stepMonth,
    expectedIncomes,
    payableBills,
    monthIncomes,
    monthBills,
    surplusSummary,
    previousMonthRecurringCount,
    isSyncingCashflow,
    saveIncome,
    deleteIncome,
    toggleIncomeReceived,
    saveBill,
    deleteBill,
    toggleBillPaid,
    repeatRecurringFromPreviousMonth,
    clearCashflowState,
  };
}

function upsertById(list, nextItem, existingId) {
  if (!existingId) return [...list, nextItem];
  return list.map((entry) => {
    if (entry.id === existingId) return nextItem;
    return entry;
  });
}

function resolveToggledIncomeStatus(currentStatus) {
  if (currentStatus === 'received') return 'expected';
  return 'received';
}

function resolveToggledBillStatus(currentStatus) {
  if (currentStatus === 'paid') return 'pending';
  return 'paid';
}
