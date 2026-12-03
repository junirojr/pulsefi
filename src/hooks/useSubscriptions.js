import { useState, useEffect, useCallback } from 'react';
import { STORAGE_KEYS } from '../domain/constants';
import {
  advanceBillingDate,
  normalizeSubscription,
  toIsoDate,
} from '../domain/subscriptions';
import { readStorageJSON, writeStorageJSON } from '../services/storageService';

/**
 * Manages subscription CRUD operations, Undo restoration, and localStorage persistence.
 * Starts clean (empty list) on first visit.
 */
export function useSubscriptions() {
  const [subscriptions, setSubscriptions] = useState(loadInitialSubscriptions);

  useEffect(() => {
    writeStorageJSON(STORAGE_KEYS.SUBSCRIPTIONS, subscriptions);
  }, [subscriptions]);

  const saveSubscription = useCallback((subscriptionDraft, existingId = null) => {
    const normalized = normalizeSubscription({
      ...subscriptionDraft,
      id: existingId || `sub_${Date.now()}`,
    });

    setSubscriptions((previousList) =>
      upsertSubscriptionWithPriceHistory(previousList, normalized, existingId)
    );

    return normalized;
  }, []);

  const updateSubscriptionStatus = useCallback((subscriptionId, nextStatus) => {
    setSubscriptions((previousList) =>
      previousList.map((entry) => {
        if (entry.id !== subscriptionId) return entry;
        return normalizeSubscription({ ...entry, status: nextStatus });
      })
    );
  }, []);

  const deleteSubscription = useCallback((subscriptionId) => {
    setSubscriptions((previousList) =>
      previousList.filter((subscription) => subscription.id !== subscriptionId)
    );
  }, []);

  const restoreSubscription = useCallback((deletedSubscription) => {
    setSubscriptions((previousList) => {
      const alreadyExists = previousList.some(
        (existing) => existing.id === deletedSubscription.id
      );
      if (alreadyExists) return previousList;
      return [...previousList, normalizeSubscription(deletedSubscription)];
    });
  }, []);

  const markAsPaid = useCallback((subscription) => {
    const nextDueDate = advanceBillingDate(subscription.dueDate, subscription.cycle);
    setSubscriptions((previousList) =>
      previousList.map((entry) =>
        applyUpdatedDueDateIfMatch(entry, subscription.id, nextDueDate)
      )
    );
    return nextDueDate;
  }, []);

  const clearAll = useCallback(() => {
    setSubscriptions([]);
  }, []);

  const replaceAll = useCallback((nextSubscriptions) => {
    setSubscriptions(nextSubscriptions);
  }, []);

  return {
    subscriptions,
    saveSubscription,
    updateSubscriptionStatus,
    deleteSubscription,
    restoreSubscription,
    markAsPaid,
    clearAll,
    replaceAll,
  };
}

function loadInitialSubscriptions() {
  const savedSubscriptions = readStorageJSON(STORAGE_KEYS.SUBSCRIPTIONS, null);
  if (Array.isArray(savedSubscriptions)) {
    return savedSubscriptions.map(normalizeSubscription);
  }
  return [];
}

function upsertSubscriptionWithPriceHistory(previousList, normalized, existingId) {
  if (!existingId) return [...previousList, normalized];

  return previousList.map((entry) => {
    if (entry.id !== existingId) return entry;

    const existingHistory = readExistingPriceHistory(entry);
    const didPriceChange =
      entry.price !== normalized.price || entry.currency !== normalized.currency;

    if (!didPriceChange) {
      return { ...normalized, priceHistory: existingHistory };
    }

    const updatedHistory = [
      ...existingHistory,
      {
        date: toIsoDate(new Date()),
        price: entry.price,
        currency: entry.currency,
      },
    ].slice(-24);

    return { ...normalized, priceHistory: updatedHistory };
  });
}

function readExistingPriceHistory(entry) {
  if (Array.isArray(entry.priceHistory)) return entry.priceHistory;
  return [];
}

function applyUpdatedDueDateIfMatch(entry, targetId, nextDueDate) {
  if (entry.id !== targetId) return entry;
  return { ...entry, dueDate: nextDueDate };
}
