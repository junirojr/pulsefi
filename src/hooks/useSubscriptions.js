import { useState, useEffect, useCallback } from 'react';
import { STORAGE_KEYS } from '../domain/constants';
import { getDefaultSubscriptions } from '../domain/mockData';
import { advanceBillingDate, normalizeSubscription } from '../domain/subscriptions';
import { readStorageJSON, writeStorageJSON } from '../services/storageService';

/**
 * Carrega assinaturas do localStorage ou inicializa com os 5 itens de demonstração.
 */
function loadInitialSubscriptions() {
  const saved = readStorageJSON(STORAGE_KEYS.SUBSCRIPTIONS, null);
  if (Array.isArray(saved) && saved.length > 0) {
    return saved.map(normalizeSubscription);
  }
  const defaults = getDefaultSubscriptions();
  writeStorageJSON(STORAGE_KEYS.SUBSCRIPTIONS, defaults);
  return defaults;
}

/**
 * Hook de estado e operações CRUD das assinaturas com persistência automática.
 */
export function useSubscriptions() {
  const [subscriptions, setSubscriptions] = useState(loadInitialSubscriptions);

  useEffect(() => {
    writeStorageJSON(STORAGE_KEYS.SUBSCRIPTIONS, subscriptions);
  }, [subscriptions]);

  const saveSubscription = useCallback((draft, existingId = null) => {
    const normalized = normalizeSubscription({
      ...draft,
      id: existingId || `sub_${Date.now()}`,
    });

    setSubscriptions((prev) =>
      existingId
        ? prev.map((item) => (item.id === existingId ? normalized : item))
        : [...prev, normalized]
    );

    return normalized;
  }, []);

  const deleteSubscription = useCallback((id) => {
    setSubscriptions((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const markAsPaid = useCallback((sub) => {
    const nextDate = advanceBillingDate(sub.dueDate, sub.cycle);
    setSubscriptions((prev) =>
      prev.map((item) =>
        item.id === sub.id ? { ...item, dueDate: nextDate } : item
      )
    );
    return nextDate;
  }, []);

  const resetToDemo = useCallback(() => {
    const defaults = getDefaultSubscriptions();
    setSubscriptions(defaults);
    return defaults;
  }, []);

  const replaceAll = useCallback((nextList) => {
    setSubscriptions(nextList);
  }, []);

  return {
    subscriptions,
    saveSubscription,
    deleteSubscription,
    markAsPaid,
    resetToDemo,
    replaceAll,
  };
}
