import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { normalizeCardInstallment } from '../domain/cardInstallments';
import {
  calculateBankAccountsSummary,
  normalizeBankAccount,
} from '../domain/bankAccounts';
import {
  calculateSharedSettlement,
  normalizeSharedExpense,
} from '../domain/sharedExpenses';
import { generateClientUuid } from '../domain/monthlyCashflow';
import { canSyncCashflowToSupabase } from '../services/cashflowService';
import {
  clearLocalWave9Data,
  deleteRemoteBankAccount,
  deleteRemoteCardInstallment,
  deleteRemoteSharedExpense,
  fetchRemoteWave9Bundle,
  loadLocalBankAccounts,
  loadLocalCardInstallments,
  loadLocalSharedExpenses,
  saveLocalBankAccounts,
  saveLocalCardInstallments,
  saveLocalSharedExpenses,
  upsertRemoteBankAccount,
  upsertRemoteCardInstallment,
  upsertRemoteSharedExpense,
} from '../services/wave9StorageService';
import { trackSyncOperation } from '../services/syncStatusStore';

/**
 * Manages Wave 9 collections (card installments, bank accounts, shared expenses)
 * with localStorage persistence and Supabase REST cloud sync.
 */
export function useWave9State({ session, cloudConfig, selectedMonth }) {
  const [cardInstallments, setCardInstallments] = useState(
    loadLocalCardInstallments
  );
  const [bankAccounts, setBankAccounts] = useState(loadLocalBankAccounts);
  const [sharedExpenses, setSharedExpenses] = useState(loadLocalSharedExpenses);

  const activeUidRef = useRef(session?.uid || null);
  const hydratedUidRef = useRef(null);

  useEffect(() => {
    activeUidRef.current = session?.uid || null;
    if (!session) hydratedUidRef.current = null;
  }, [session]);

  useEffect(() => {
    saveLocalCardInstallments(cardInstallments);
  }, [cardInstallments]);

  useEffect(() => {
    saveLocalBankAccounts(bankAccounts);
  }, [bankAccounts]);

  useEffect(() => {
    saveLocalSharedExpenses(sharedExpenses);
  }, [sharedExpenses]);

  useEffect(() => {
    if (!canSyncCashflowToSupabase(session, cloudConfig)) return;
    if (hydratedUidRef.current === session.uid) return;

    const requestedUid = session.uid;
    hydratedUidRef.current = requestedUid;

    fetchRemoteWave9Bundle(session, cloudConfig)
      .then((bundle) => {
        if (!bundle || activeUidRef.current !== requestedUid) return;
        if (Array.isArray(bundle.installments) && bundle.installments.length > 0) {
          setCardInstallments(bundle.installments);
        }
        if (Array.isArray(bundle.bankAccounts) && bundle.bankAccounts.length > 0) {
          setBankAccounts(bundle.bankAccounts);
        }
        if (Array.isArray(bundle.sharedExpenses) && bundle.sharedExpenses.length > 0) {
          setSharedExpenses(bundle.sharedExpenses);
        }
      })
      .catch(() => {});
  }, [session, cloudConfig]);

  const bankAccountsSummary = useMemo(
    () => calculateBankAccountsSummary(bankAccounts),
    [bankAccounts]
  );

  const sharedSettlement = useMemo(
    () => calculateSharedSettlement({ sharedExpenses, selectedMonth }),
    [sharedExpenses, selectedMonth]
  );

  const addCardInstallment = useCallback(
    (draft) => {
      const normalized = normalizeCardInstallment({
        ...draft,
        id: generateClientUuid(),
      });
      setCardInstallments((prev) => [normalized, ...prev]);
      trackSyncOperation(
        `parcelamento ${normalized.description}`,
        () => upsertRemoteCardInstallment(normalized, session, cloudConfig),
        `card_inst_${normalized.id}`
      );
      return normalized;
    },
    [session, cloudConfig]
  );

  const deleteCardInstallment = useCallback(
    (id) => {
      setCardInstallments((prev) => prev.filter((item) => item.id !== id));
      trackSyncOperation(
        'remover parcelamento cartão',
        () => deleteRemoteCardInstallment(id, session, cloudConfig),
        `card_inst_del_${id}`
      );
    },
    [session, cloudConfig]
  );

  const saveBankAccount = useCallback(
    (draft, existingId = null) => {
      const normalized = normalizeBankAccount({
        ...draft,
        id: existingId || generateClientUuid(),
      });
      setBankAccounts((prev) => upsertById(prev, normalized, existingId));
      trackSyncOperation(
        `conta ${normalized.name}`,
        () => upsertRemoteBankAccount(normalized, session, cloudConfig),
        `bank_acc_${normalized.id}`
      );
      return normalized;
    },
    [session, cloudConfig]
  );

  const deleteBankAccount = useCallback(
    (id) => {
      setBankAccounts((prev) => prev.filter((item) => item.id !== id));
      trackSyncOperation(
        'remover conta bancária',
        () => deleteRemoteBankAccount(id, session, cloudConfig),
        `bank_acc_del_${id}`
      );
    },
    [session, cloudConfig]
  );

  const addSharedExpense = useCallback(
    (draft) => {
      const normalized = normalizeSharedExpense({
        ...draft,
        id: generateClientUuid(),
      });
      setSharedExpenses((prev) => [normalized, ...prev]);
      trackSyncOperation(
        `despesa dividida ${normalized.description}`,
        () => upsertRemoteSharedExpense(normalized, session, cloudConfig),
        `shared_${normalized.id}`
      );
      return normalized;
    },
    [session, cloudConfig]
  );

  const toggleSharedExpenseSettled = useCallback(
    (item) => {
      const nextStatus = resolveToggledSettledStatus(item.status);
      const updated = { ...item, status: nextStatus };
      setSharedExpenses((prev) => upsertById(prev, updated, item.id));
      trackSyncOperation(
        `acerto ${updated.description}`,
        () => upsertRemoteSharedExpense(updated, session, cloudConfig),
        `shared_${updated.id}`
      );
      return updated;
    },
    [session, cloudConfig]
  );

  const deleteSharedExpense = useCallback(
    (id) => {
      setSharedExpenses((prev) => prev.filter((item) => item.id !== id));
      trackSyncOperation(
        'remover despesa dividida',
        () => deleteRemoteSharedExpense(id, session, cloudConfig),
        `shared_del_${id}`
      );
    },
    [session, cloudConfig]
  );

  const resetWave9State = useCallback(() => {
    setCardInstallments([]);
    setBankAccounts([]);
    setSharedExpenses([]);
    clearLocalWave9Data();
  }, []);

  return {
    cardInstallments,
    addCardInstallment,
    deleteCardInstallment,
    bankAccounts,
    bankAccountsSummary,
    saveBankAccount,
    deleteBankAccount,
    sharedExpenses,
    sharedSettlement,
    addSharedExpense,
    toggleSharedExpenseSettled,
    deleteSharedExpense,
    resetWave9State,
  };
}

function upsertById(list, item, existingId) {
  if (!existingId) return [item, ...list];
  const exists = list.some((entry) => entry.id === existingId);
  if (!exists) return [item, ...list];
  return list.map((entry) => {
    if (entry.id === existingId) return item;
    return entry;
  });
}

function resolveToggledSettledStatus(currentStatus) {
  if (currentStatus === 'settled') return 'open';
  return 'settled';
}
