import { useState, useEffect, useCallback } from 'react';
import { STORAGE_KEYS } from '../domain/constants';
import { advanceBillingDate, normalizeSubscription } from '../domain/subscriptions';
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
      upsertSubscriptionInList(previousList, normalized, existingId)
    );

    return normalized;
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

function upsertSubscriptionInList(previousList, normalized, existingId) {
  if (!existingId) return [...previousList, normalized];

  return previousList.map((entry) => {
    if (entry.id === existingId) return normalized;
    return entry;
  });
}

function applyUpdatedDueDateIfMatch(entry, targetId, nextDueDate) {
  if (entry.id !== targetId) return entry;
  return { ...entry, dueDate: nextDueDate };
}
