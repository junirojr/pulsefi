import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { generateClientUuid } from '../domain/monthlyCashflow';
import {
  applyMovementToInvestment,
  calculatePortfolioSummary,
  calculateRebalancingSuggestions,
  DEFAULT_ALLOCATION_TARGETS,
  normalizeInvestment,
  normalizeInvestmentMovement,
} from '../domain/investments';
import { canSyncCashflowToSupabase } from '../services/cashflowService';
import {
  clearLocalInvestments,
  deleteRemoteInvestment,
  fetchRemoteInvestmentsData,
  loadLocalAllocationTargets,
  loadLocalInvestmentMovements,
  loadLocalInvestments,
  saveLocalAllocationTargets,
  saveLocalInvestmentMovements,
  saveLocalInvestments,
  upsertRemoteInvestment,
  upsertRemoteInvestmentMovement,
} from '../services/investmentsService';
import { trackSyncOperation } from '../services/syncStatusStore';
import { fetchLiveQuotesInBrl } from '../services/marketQuotesService';

/**
 * Manages Wave 6 Investments portfolio, movements, live quotes, and rebalancing targets.
 */
export function useInvestments({ selectedMonth, session, cloudConfig }) {
  const [investments, setInvestments] = useState(loadLocalInvestments);
  const [movements, setMovements] = useState(loadLocalInvestmentMovements);
  const [allocationTargets, setAllocationTargets] = useState(
    loadLocalAllocationTargets
  );
  const [isRefreshingQuotes, setIsRefreshingQuotes] = useState(false);

  const activeUidRef = useRef(session?.uid || null);
  const hydratedUidRef = useRef(null);

  useEffect(() => {
    activeUidRef.current = session?.uid || null;
    if (!session) {
      hydratedUidRef.current = null;
    }
  }, [session]);

  useEffect(() => {
    saveLocalInvestments(investments);
  }, [investments]);

  useEffect(() => {
    saveLocalInvestmentMovements(movements);
  }, [movements]);

  useEffect(() => {
    saveLocalAllocationTargets(allocationTargets);
  }, [allocationTargets]);

  useEffect(() => {
    if (!canSyncCashflowToSupabase(session, cloudConfig)) return;
    if (hydratedUidRef.current === session.uid) return;

    const requestedUid = session.uid;
    hydratedUidRef.current = requestedUid;

    fetchRemoteInvestmentsData(session, cloudConfig)
      .then((remoteData) => {
        if (!remoteData || activeUidRef.current !== requestedUid) return;
        const hasRemote =
          remoteData.investments.length > 0 || remoteData.movements.length > 0;
        if (hasRemote) {
          setInvestments(remoteData.investments);
          setMovements(remoteData.movements);
          return;
        }

        const localInv = loadLocalInvestments();
        const localMov = loadLocalInvestmentMovements();
        if (localInv.length === 0 && localMov.length === 0) return;

        trackSyncOperation(
          'investimentos iniciais',
          () =>
            Promise.all(
              localInv.map((item) =>
                upsertRemoteInvestment(item, session, cloudConfig)
              )
            ).then(() =>
              Promise.all(
                localMov.map((mov) =>
                  upsertRemoteInvestmentMovement(mov, session, cloudConfig)
                )
              )
            ),
          `inv_initial_${requestedUid}`
        );
      })
      .catch(() => {});
  }, [session, cloudConfig]);

  const portfolioSummary = useMemo(
    () =>
      calculatePortfolioSummary({
        investments,
        movements,
        selectedMonth,
      }),
    [investments, movements, selectedMonth]
  );

  const rebalancing = useMemo(
    () => calculateRebalancingSuggestions(portfolioSummary, allocationTargets),
    [portfolioSummary, allocationTargets]
  );

  const saveInvestment = useCallback(
    (draft, existingId = null) => {
      const normalized = normalizeInvestment({
        ...draft,
        id: existingId || generateClientUuid(),
        createdAt: draft?.createdAt || new Date().toISOString(),
      });

      setInvestments((previous) => upsertById(previous, normalized, existingId));
      trackSyncOperation(
        `investimento ${normalized.name}`,
        () => upsertRemoteInvestment(normalized, session, cloudConfig),
        `inv_${normalized.id}`
      );
      return normalized;
    },
    [session, cloudConfig]
  );

  const deleteInvestment = useCallback(
    (investmentId) => {
      setInvestments((previous) =>
        previous.filter((item) => item.id !== investmentId)
      );
      setMovements((previous) =>
        previous.filter((mov) => mov.investmentId !== investmentId)
      );
      deleteRemoteInvestment(investmentId, session, cloudConfig).catch(() => {});
    },
    [session, cloudConfig]
  );

  const recordMovement = useCallback(
    (draft) => {
      const target = investments.find((item) => item.id === draft?.investmentId);
      if (!target) return null;

      const normalizedMov = normalizeInvestmentMovement({
        ...draft,
        id: generateClientUuid(),
        createdAt: new Date().toISOString(),
      });
      if (normalizedMov.amount <= 0) return null;

      const updatedInvestment = applyMovementToInvestment(target, normalizedMov);

      setInvestments((previous) =>
        upsertById(previous, updatedInvestment, updatedInvestment.id)
      );
      setMovements((previous) => [normalizedMov, ...previous]);

      trackSyncOperation(
        `movimentação ${updatedInvestment.name}`,
        () =>
          upsertRemoteInvestment(updatedInvestment, session, cloudConfig).then(
            () => upsertRemoteInvestmentMovement(normalizedMov, session, cloudConfig)
          ),
        `inv_mov_${normalizedMov.id}`
      );

      return { movement: normalizedMov, investment: updatedInvestment };
    },
    [investments, session, cloudConfig]
  );

  const refreshMarketQuotes = useCallback(async () => {
    setIsRefreshingQuotes(true);
    try {
      const priceMap = await fetchLiveQuotesInBrl(investments);
      if (priceMap.size === 0) return 0;

      const updatedAssets = [];
      const nextList = investments.map((asset) => {
        const unitPrice = priceMap.get(asset.ticker);
        if (!unitPrice || asset.quantity <= 0) return asset;
        const nextCurrentValue = Math.round(unitPrice * asset.quantity * 100) / 100;
        if (nextCurrentValue === asset.currentValue) return asset;
        const updated = normalizeInvestment({
          ...asset,
          currentValue: nextCurrentValue,
        });
        updatedAssets.push(updated);
        return updated;
      });

      if (updatedAssets.length > 0) {
        setInvestments(nextList);
        for (const asset of updatedAssets) {
          upsertRemoteInvestment(asset, session, cloudConfig).catch(() => {});
        }
      }

      return updatedAssets.length;
    } finally {
      setIsRefreshingQuotes(false);
    }
  }, [investments, session, cloudConfig]);

  const updateAllocationTargets = useCallback((nextTargets) => {
    setAllocationTargets({ ...DEFAULT_ALLOCATION_TARGETS, ...nextTargets });
  }, []);

  const clearInvestmentsState = useCallback(() => {
    setInvestments([]);
    setMovements([]);
    setAllocationTargets({ ...DEFAULT_ALLOCATION_TARGETS });
    hydratedUidRef.current = null;
    clearLocalInvestments();
  }, []);

  return {
    investments,
    movements,
    allocationTargets,
    portfolioSummary,
    rebalancing,
    isRefreshingQuotes,
    saveInvestment,
    deleteInvestment,
    recordMovement,
    refreshMarketQuotes,
    updateAllocationTargets,
    clearInvestmentsState,
  };
}

function upsertById(list, nextItem, existingId) {
  if (!existingId) return [...list, nextItem];
  return list.map((entry) => {
    if (entry.id === existingId) return nextItem;
    return entry;
  });
}
