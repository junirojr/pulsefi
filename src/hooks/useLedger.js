import { useState, useEffect, useCallback, useRef } from 'react';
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

  const clearLedgerState = useCallback(() => {
    setTransactions([]);
    hydratedUidRef.current = null;
    clearLocalTransactions();
  }, []);

  return {
    transactions,
    saveTransaction,
    deleteTransaction,
    syncSettledBillTransaction,
    syncSettledIncomeTransaction,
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
