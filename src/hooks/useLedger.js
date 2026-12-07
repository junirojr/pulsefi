import { useState, useEffect, useCallback, useRef } from 'react';
import {
  buildInformalEntryTransactionDraft,
  buildInstallmentTransactionDraft,
} from '../domain/debts';
import { normalizeTransaction } from '../domain/ledger';
import { generateClientUuid } from '../domain/monthlyCashflow';
import { canSyncCashflowToSupabase } from '../services/cashflowService';
import {
  clearLocalTransactions,
  deleteRemoteTransaction,
  fetchRemoteTransactions,
  loadLocalTransactions,
  saveLocalTransactions,
  upsertRemoteTransaction,
  upsertRemoteTransactionsBatch,
} from '../services/ledgerService';

/**
 * Manages Wave 2 retrospective ledger transactions with automatic
 * anti-double-counting settlement bridges for PayableBills and ExpectedIncomes.
 */
export function useLedger({ session, cloudConfig }) {
  const [transactions, setTransactions] = useState(loadLocalTransactions);

  const activeUidRef = useRef(session?.uid || null);
  const hydratedUidRef = useRef(null);

  useEffect(() => {
    activeUidRef.current = session?.uid || null;
    if (!session) {
      hydratedUidRef.current = null;
    }
  }, [session]);

  useEffect(() => {
    saveLocalTransactions(transactions);
  }, [transactions]);

  useEffect(() => {
    if (!canSyncCashflowToSupabase(session, cloudConfig)) return;
    if (hydratedUidRef.current === session.uid) return;

    const requestedUid = session.uid;
    hydratedUidRef.current = requestedUid;

    fetchRemoteTransactions(session, cloudConfig)
      .then((remoteList) => {
        if (!remoteList || activeUidRef.current !== requestedUid) return;
        if (remoteList.length > 0) {
          setTransactions(remoteList);
          return;
        }

        const localList = loadLocalTransactions();
        for (const tx of localList) {
          upsertRemoteTransaction(tx, session, cloudConfig).catch(() => {});
        }
      })
      .catch(() => {});
  }, [session, cloudConfig]);

  const saveTransaction = useCallback(
    (draft, existingId = null) => {
      const normalized = normalizeTransaction({
        ...draft,
        id: existingId || generateClientUuid(),
      });

      setTransactions((previous) => upsertById(previous, normalized, existingId));
      upsertRemoteTransaction(normalized, session, cloudConfig).catch(() => {});
      return normalized;
    },
    [session, cloudConfig]
  );

  const deleteTransaction = useCallback(
    (transactionId) => {
      setTransactions((previous) =>
        previous.filter((entry) => entry.id !== transactionId)
      );
      deleteRemoteTransaction(transactionId, session, cloudConfig).catch(() => {});
    },
    [session, cloudConfig]
  );

  const syncSettledBillTransaction = useCallback(
    (bill, nextStatus) => {
      if (nextStatus === 'paid') {
        setTransactions((previous) => {
          const alreadyLinked = previous.find(
            (entry) => entry.payableBillId === bill.id
          );
          if (alreadyLinked) return previous;

          const linkedTx = normalizeTransaction({
            id: generateClientUuid(),
            type: 'expense',
            description: bill.name,
            amount: bill.amount,
            occurredDate: bill.dueDate,
            category: bill.category,
            accountName: bill.cardMeta || 'Conta Principal',
            payableBillId: bill.id,
            notes: bill.notes || '',
          });
          upsertRemoteTransaction(linkedTx, session, cloudConfig).catch(() => {});
          return [linkedTx, ...previous];
        });
        return;
      }

      setTransactions((previous) => {
        const linked = previous.find((entry) => entry.payableBillId === bill.id);
        if (!linked) return previous;
        deleteRemoteTransaction(linked.id, session, cloudConfig).catch(() => {});
        return previous.filter((entry) => entry.id !== linked.id);
      });
    },
    [session, cloudConfig]
  );

  const syncSettledIncomeTransaction = useCallback(
    (income, nextStatus) => {
      if (nextStatus === 'received') {
        setTransactions((previous) => {
          const alreadyLinked = previous.find(
            (entry) => entry.expectedIncomeId === income.id
          );
          if (alreadyLinked) return previous;

          const linkedTx = normalizeTransaction({
            id: generateClientUuid(),
            type: 'income',
            description: income.description,
            amount: income.amount,
            occurredDate: income.expectedDate,
            category: 'Outros',
            accountName: 'Conta Principal',
            fundingSource: income.fundingSource,
            expectedIncomeId: income.id,
          });
          upsertRemoteTransaction(linkedTx, session, cloudConfig).catch(() => {});
          return [linkedTx, ...previous];
        });
        return;
      }

      setTransactions((previous) => {
        const linked = previous.find(
          (entry) => entry.expectedIncomeId === income.id
        );
        if (!linked) return previous;
        deleteRemoteTransaction(linked.id, session, cloudConfig).catch(() => {});
        return previous.filter((entry) => entry.id !== linked.id);
      });
    },
    [session, cloudConfig]
  );

  const syncSettledInstallmentTransaction = useCallback(
    (installment, debt, counterparty, nextStatus, paidDate) => {
      if (nextStatus === 'paid') {
        const candidateId = generateClientUuid();
        const draft = buildInstallmentTransactionDraft({
          installment,
          debt,
          counterparty,
          paidDate,
        });
        const linkedTx = normalizeTransaction({
          ...draft,
          id: candidateId,
        });

        setTransactions((previous) => {
          const alreadyLinked = previous.find(
            (entry) => entry.debtInstallmentId === installment.id
          );
          if (alreadyLinked) return previous;
          upsertRemoteTransaction(linkedTx, session, cloudConfig).catch(() => {});
          return [linkedTx, ...previous];
        });
        return candidateId;
      }

      setTransactions((previous) => {
        const linked = previous.find(
          (entry) => entry.debtInstallmentId === installment.id
        );
        if (!linked) return previous;
        deleteRemoteTransaction(linked.id, session, cloudConfig).catch(() => {});
        return previous.filter((entry) => entry.id !== linked.id);
      });
      return null;
    },
    [session, cloudConfig]
  );

  const syncInformalDebtPaymentTransaction = useCallback(
    (debtEntry, debt, counterparty, action = 'add') => {
      if (action === 'delete') {
        setTransactions((previous) => {
          const linked = previous.find(
            (entry) => entry.debtEntryId === debtEntry.id
          );
          if (!linked) return previous;
          deleteRemoteTransaction(linked.id, session, cloudConfig).catch(
            () => {}
          );
          return previous.filter((entry) => entry.id !== linked.id);
        });
        return null;
      }

      if (debtEntry.entryType !== 'payment') return null;

      const candidateId = generateClientUuid();
      const draft = buildInformalEntryTransactionDraft({
        entry: debtEntry,
        debt,
        counterparty,
      });
      const linkedTx = normalizeTransaction({
        ...draft,
        id: candidateId,
      });

      setTransactions((previous) => {
        const alreadyLinked = previous.find(
          (entry) => entry.debtEntryId === debtEntry.id
        );
        if (alreadyLinked) return previous;
        upsertRemoteTransaction(linkedTx, session, cloudConfig).catch(() => {});
        return [linkedTx, ...previous];
      });
      return candidateId;
    },
    [session, cloudConfig]
  );

  const importTransactionsBatch = useCallback(
    (drafts) => {
      if (!Array.isArray(drafts) || drafts.length === 0) return 0;

      let insertedCount = 0;
      const insertedItems = [];

      setTransactions((previous) => {
        const existingHashes = new Set();
        for (const item of previous) {
          if (item.importHash) existingHashes.add(item.importHash);
        }

        for (const draft of drafts) {
          const normalized = normalizeTransaction({
            ...draft,
            id: generateClientUuid(),
          });
          if (normalized.importHash && existingHashes.has(normalized.importHash)) {
            continue;
          }
          if (normalized.importHash) {
            existingHashes.add(normalized.importHash);
          }
          insertedItems.push(normalized);
        }

        insertedCount = insertedItems.length;
        if (insertedCount === 0) return previous;

        upsertRemoteTransactionsBatch(insertedItems, session, cloudConfig).catch(
          () => {}
        );
        return [...insertedItems, ...previous];
      });

      return insertedCount;
    },
    [session, cloudConfig]
  );

  const recategorizeTransactionsBatch = useCallback(
    (updates) => {
      if (!Array.isArray(updates) || updates.length === 0) return 0;

      const categoryById = new Map();
      for (const entry of updates) {
        if (entry?.id && entry?.category) {
          categoryById.set(entry.id, entry.category);
        }
      }
      if (categoryById.size === 0) return 0;

      const changedItems = [];
      const nextList = transactions.map((item) => {
        const nextCategory = categoryById.get(item.id);
        if (!nextCategory || nextCategory === item.category) return item;
        const updatedItem = normalizeTransaction({
          ...item,
          category: nextCategory,
        });
        changedItems.push(updatedItem);
        return updatedItem;
      });

      if (changedItems.length === 0) return 0;

      setTransactions(nextList);
      upsertRemoteTransactionsBatch(changedItems, session, cloudConfig).catch(
        () => {}
      );
      return changedItems.length;
    },
    [transactions, session, cloudConfig]
  );

  const standardizeTransactionsBatch = useCallback(
    (renameSuggestions) => {
      if (!Array.isArray(renameSuggestions) || renameSuggestions.length === 0) {
        return 0;
      }

      const patchById = new Map();
      for (const entry of renameSuggestions) {
        if (entry?.id && entry?.cleanDescription) {
          patchById.set(entry.id, entry);
        }
      }
      if (patchById.size === 0) return 0;

      const changedItems = [];
      const nextList = transactions.map((item) => {
        const patch = patchById.get(item.id);
        if (!patch) return item;
        const nextDescription = patch.cleanDescription || item.description;
        const nextCategory = patch.suggestedCategory || item.category;
        if (
          nextDescription === item.description &&
          nextCategory === item.category
        ) {
          return item;
        }
        const updatedItem = normalizeTransaction({
          ...item,
          description: nextDescription,
          category: nextCategory,
        });
        changedItems.push(updatedItem);
        return updatedItem;
      });

      if (changedItems.length === 0) return 0;

      setTransactions(nextList);
      upsertRemoteTransactionsBatch(changedItems, session, cloudConfig).catch(
        () => {}
      );
      return changedItems.length;
    },
    [transactions, session, cloudConfig]
  );

  const clearLedgerState = useCallback(() => {
    setTransactions([]);
    hydratedUidRef.current = null;
    clearLocalTransactions();
  }, []);

  return {
    transactions,
    saveTransaction,
    deleteTransaction,
    importTransactionsBatch,
    recategorizeTransactionsBatch,
    standardizeTransactionsBatch,
    syncSettledBillTransaction,
    syncSettledIncomeTransaction,
    syncSettledInstallmentTransaction,
    syncInformalDebtPaymentTransaction,
    clearLedgerState,
  };
}

function upsertById(list, nextItem, existingId) {
  if (!existingId) return [nextItem, ...list];
  return list.map((entry) => {
    if (entry.id === existingId) return nextItem;
    return entry;
  });
}
