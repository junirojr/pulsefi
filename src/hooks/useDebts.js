import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  calculateCounterpartyBalances,
  generateFormalInstallments,
  normalizeCounterparty,
  normalizeDebt,
  normalizeDebtEntry,
} from '../domain/debts';
import { generateClientUuid } from '../domain/monthlyCashflow';
import { toIsoDate } from '../domain/subscriptions';
import { canSyncCashflowToSupabase } from '../services/cashflowService';
import {
  clearLocalDebts,
  deleteRemoteCounterparty,
  deleteRemoteDebt,
  deleteRemoteDebtEntry,
  fetchRemoteDebtsBundle,
  loadLocalCounterparties,
  loadLocalDebtEntries,
  loadLocalDebtInstallments,
  loadLocalDebts,
  saveLocalCounterparties,
  saveLocalDebtEntries,
  saveLocalDebtInstallments,
  saveLocalDebts,
  upsertRemoteCounterparty,
  upsertRemoteDebt,
  upsertRemoteDebtEntry,
  upsertRemoteDebtInstallment,
  upsertRemoteDebtInstallments,
} from '../services/debtsService';
import { trackSyncOperation } from '../services/syncStatusStore';

/**
 * Manages Wave 3 counterparties, formal/informal debts, installments,
 * and open-account entries with hybrid localStorage + Supabase REST persistence.
 */
export function useDebts({ session, cloudConfig }) {
  const [counterparties, setCounterparties] = useState(loadLocalCounterparties);
  const [debts, setDebts] = useState(loadLocalDebts);
  const [debtInstallments, setDebtInstallments] = useState(
    loadLocalDebtInstallments
  );
  const [debtEntries, setDebtEntries] = useState(loadLocalDebtEntries);

  const activeUidRef = useRef(session?.uid || null);
  const hydratedUidRef = useRef(null);

  useEffect(() => {
    activeUidRef.current = session?.uid || null;
    if (!session) {
      hydratedUidRef.current = null;
    }
  }, [session]);

  useEffect(() => {
    saveLocalCounterparties(counterparties);
  }, [counterparties]);

  useEffect(() => {
    saveLocalDebts(debts);
  }, [debts]);

  useEffect(() => {
    saveLocalDebtInstallments(debtInstallments);
  }, [debtInstallments]);

  useEffect(() => {
    saveLocalDebtEntries(debtEntries);
  }, [debtEntries]);

  useEffect(() => {
    if (!canSyncCashflowToSupabase(session, cloudConfig)) return;
    if (hydratedUidRef.current === session.uid) return;

    const requestedUid = session.uid;
    hydratedUidRef.current = requestedUid;

    fetchRemoteDebtsBundle(session, cloudConfig)
      .then((remoteBundle) => {
        if (!remoteBundle || activeUidRef.current !== requestedUid) return;

        const hasRemoteRecords =
          remoteBundle.counterparties.length > 0 ||
          remoteBundle.debts.length > 0 ||
          remoteBundle.debtInstallments.length > 0 ||
          remoteBundle.debtEntries.length > 0;

        if (hasRemoteRecords) {
          setCounterparties(remoteBundle.counterparties);
          setDebts(remoteBundle.debts);
          setDebtInstallments(remoteBundle.debtInstallments);
          setDebtEntries(remoteBundle.debtEntries);
          return;
        }

        const localCounterparties = loadLocalCounterparties();
        const localDebts = loadLocalDebts();
        const localInstallments = loadLocalDebtInstallments();
        const localEntries = loadLocalDebtEntries();

        Promise.all(
          localCounterparties.map((person) =>
            upsertRemoteCounterparty(person, session, cloudConfig)
          )
        )
          .then(() =>
            Promise.all(
              localDebts.map((debt) =>
                upsertRemoteDebt(debt, session, cloudConfig)
              )
            )
          )
          .then(() =>
            Promise.all([
              upsertRemoteDebtInstallments(
                localInstallments,
                session,
                cloudConfig
              ),
              ...localEntries.map((entry) =>
                upsertRemoteDebtEntry(entry, session, cloudConfig)
              ),
            ])
          )
          .catch(() => {});
      })
      .catch(() => {});
  }, [session, cloudConfig]);

  const counterpartyBalances = useMemo(
    () =>
      calculateCounterpartyBalances({
        counterparties,
        debts,
        debtInstallments,
        debtEntries,
      }),
    [counterparties, debts, debtInstallments, debtEntries]
  );

  const saveCounterparty = useCallback(
    (draft, existingId = null) => {
      const normalized = normalizeCounterparty({
        ...draft,
        id: existingId || generateClientUuid(),
      });

      setCounterparties((previous) =>
        upsertById(previous, normalized, existingId)
      );
      upsertRemoteCounterparty(normalized, session, cloudConfig).catch(() => {});
      return normalized;
    },
    [session, cloudConfig]
  );

  const deleteCounterparty = useCallback(
    (counterpartyId) => {
      const removedDebtIds = new Set(
        debts
          .filter((item) => item.counterpartyId === counterpartyId)
          .map((item) => item.id)
      );

      setCounterparties((previous) =>
        previous.filter((item) => item.id !== counterpartyId)
      );
      setDebts((previous) =>
        previous.filter((item) => item.counterpartyId !== counterpartyId)
      );
      setDebtInstallments((previous) =>
        previous.filter((item) => !removedDebtIds.has(item.debtId))
      );
      setDebtEntries((previous) =>
        previous.filter((item) => !removedDebtIds.has(item.debtId))
      );

      deleteRemoteCounterparty(counterpartyId, session, cloudConfig).catch(
        () => {}
      );
    },
    [debts, session, cloudConfig]
  );

  const createDebt = useCallback(
    (draft) => {
      const debtId = generateClientUuid();
      const normalizedDebt = normalizeDebt({
        ...draft,
        id: debtId,
      });

      setDebts((previous) => [normalizedDebt, ...previous]);

      if (normalizedDebt.kind === 'formal') {
        const generated = generateFormalInstallments({
          debtId: normalizedDebt.id,
          totalAmount: normalizedDebt.totalAmount,
          installmentsCount: normalizedDebt.installmentsCount,
          firstDueDate: normalizedDebt.firstDueDate,
        });
        setDebtInstallments((previous) => [...previous, ...generated]);
        trackSyncOperation(
          `dívida ${normalizedDebt.title}`,
          () =>
            upsertRemoteDebt(normalizedDebt, session, cloudConfig).then(() =>
              upsertRemoteDebtInstallments(generated, session, cloudConfig)
            ),
          `debt_${normalizedDebt.id}`
        );
        return {
          debt: normalizedDebt,
          installments: generated,
          initialEntry: null,
        };
      }

      const initialAmount = Number(draft.initialChargeAmount) || normalizedDebt.totalAmount;
      if (initialAmount > 0) {
        const initialEntry = normalizeDebtEntry({
          id: generateClientUuid(),
          debtId: normalizedDebt.id,
          entryType: 'charge',
          amount: initialAmount,
          occurredDate: normalizedDebt.firstDueDate,
          notes: normalizedDebt.notes || 'Saldo inicial',
        });
        setDebtEntries((previous) => [initialEntry, ...previous]);
        trackSyncOperation(
          `dívida ${normalizedDebt.title}`,
          () =>
            upsertRemoteDebt(normalizedDebt, session, cloudConfig).then(() =>
              upsertRemoteDebtEntry(initialEntry, session, cloudConfig)
            ),
          `debt_${normalizedDebt.id}`
        );
        return {
          debt: normalizedDebt,
          installments: [],
          initialEntry,
        };
      }

      trackSyncOperation(
        `dívida ${normalizedDebt.title}`,
        () => upsertRemoteDebt(normalizedDebt, session, cloudConfig),
        `debt_${normalizedDebt.id}`
      );

      return {
        debt: normalizedDebt,
        installments: [],
        initialEntry: null,
      };
    },
    [session, cloudConfig]
  );

  const deleteDebt = useCallback(
    (debtId) => {
      setDebts((previous) => previous.filter((item) => item.id !== debtId));
      setDebtInstallments((previous) =>
        previous.filter((item) => item.debtId !== debtId)
      );
      setDebtEntries((previous) =>
        previous.filter((item) => item.debtId !== debtId)
      );
      deleteRemoteDebt(debtId, session, cloudConfig).catch(() => {});
    },
    [session, cloudConfig]
  );

  const toggleInstallmentPaid = useCallback(
    (installment, settledTransactionId = null, paidDate = toIsoDate(new Date())) => {
      const nextStatus = resolveNextInstallmentStatus(installment.status);
      const nextPaidAt = resolveNextPaidAt(nextStatus, paidDate);
      const nextSettledId = resolveNextSettledId(
        nextStatus,
        settledTransactionId
      );

      const updated = {
        ...installment,
        status: nextStatus,
        paidAt: nextPaidAt,
        settledTransactionId: nextSettledId,
      };

      setDebtInstallments((previous) =>
        previous.map((item) => {
          if (item.id === installment.id) return updated;
          return item;
        })
      );
      upsertRemoteDebtInstallment(updated, session, cloudConfig).catch(() => {});

      return {
        nextStatus,
        updatedInstallment: updated,
      };
    },
    [session, cloudConfig]
  );

  const linkInstallmentTransactionId = useCallback(
    (installmentId, transactionId) => {
      setDebtInstallments((previous) =>
        previous.map((item) => {
          if (item.id !== installmentId) return item;
          const updated = { ...item, settledTransactionId: transactionId };
          upsertRemoteDebtInstallment(updated, session, cloudConfig).catch(
            () => {}
          );
          return updated;
        })
      );
    },
    [session, cloudConfig]
  );

  const addInformalEntry = useCallback(
    (draft, settledTransactionId = null) => {
      const normalized = normalizeDebtEntry({
        ...draft,
        id: generateClientUuid(),
        settledTransactionId,
      });

      setDebtEntries((previous) => [normalized, ...previous]);
      upsertRemoteDebtEntry(normalized, session, cloudConfig).catch(() => {});
      return normalized;
    },
    [session, cloudConfig]
  );

  const deleteInformalEntry = useCallback(
    (entryId) => {
      setDebtEntries((previous) =>
        previous.filter((item) => item.id !== entryId)
      );
      deleteRemoteDebtEntry(entryId, session, cloudConfig).catch(() => {});
    },
    [session, cloudConfig]
  );

  const clearDebtsState = useCallback(() => {
    setCounterparties([]);
    setDebts([]);
    setDebtInstallments([]);
    setDebtEntries([]);
    hydratedUidRef.current = null;
    clearLocalDebts();
  }, []);

  return {
    counterparties,
    debts,
    debtInstallments,
    debtEntries,
    counterpartyBalances,
    saveCounterparty,
    deleteCounterparty,
    createDebt,
    deleteDebt,
    toggleInstallmentPaid,
    linkInstallmentTransactionId,
    addInformalEntry,
    deleteInformalEntry,
    clearDebtsState,
  };
}

function upsertById(list, nextItem, existingId) {
  if (!existingId) return [...list, nextItem];
  return list.map((entry) => {
    if (entry.id === existingId) return nextItem;
    return entry;
  });
}

function resolveNextInstallmentStatus(currentStatus) {
  if (currentStatus === 'paid') return 'pending';
  return 'paid';
}

function resolveNextPaidAt(nextStatus, paidDate) {
  if (nextStatus === 'paid') return paidDate;
  return null;
}

function resolveNextSettledId(nextStatus, settledTransactionId) {
  if (nextStatus === 'paid') return settledTransactionId;
  return null;
}
