import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { generateClientUuid } from '../domain/monthlyCashflow';
import {
  calculateGoalsSummary,
  normalizeSavingsGoal,
} from '../domain/savingsGoals';
import { canSyncCashflowToSupabase } from '../services/cashflowService';
import {
  clearLocalGoals,
  deleteRemoteGoal,
  fetchRemoteGoals,
  loadLocalGoals,
  saveLocalGoals,
  upsertRemoteGoal,
} from '../services/goalsService';

/**
 * Manages Wave 4 savings goals and emergency reserve linked to Projected Surplus.
 */
export function useSavingsGoals({
  projectedSurplus = 0,
  session,
  cloudConfig,
}) {
  const [goals, setGoals] = useState(loadLocalGoals);

  const activeUidRef = useRef(session?.uid || null);
  const hydratedUidRef = useRef(null);

  useEffect(() => {
    activeUidRef.current = session?.uid || null;
    if (!session) {
      hydratedUidRef.current = null;
    }
  }, [session]);

  useEffect(() => {
    saveLocalGoals(goals);
  }, [goals]);

  useEffect(() => {
    if (!canSyncCashflowToSupabase(session, cloudConfig)) return;
    if (hydratedUidRef.current === session.uid) return;

    const requestedUid = session.uid;
    hydratedUidRef.current = requestedUid;

    fetchRemoteGoals(session, cloudConfig)
      .then((remoteList) => {
        if (!remoteList || activeUidRef.current !== requestedUid) return;
        if (remoteList.length > 0) {
          setGoals(remoteList);
          return;
        }

        const localList = loadLocalGoals();
        for (const goal of localList) {
          upsertRemoteGoal(goal, session, cloudConfig).catch(() => {});
        }
      })
      .catch(() => {});
  }, [session, cloudConfig]);

  const goalsSummary = useMemo(
    () => calculateGoalsSummary(goals, projectedSurplus),
    [goals, projectedSurplus]
  );

  const saveGoal = useCallback(
    (draft, existingId = null) => {
      const normalized = normalizeSavingsGoal({
        ...draft,
        id: existingId || generateClientUuid(),
      });

      setGoals((previous) => upsertById(previous, normalized, existingId));
      upsertRemoteGoal(normalized, session, cloudConfig).catch(() => {});
      return normalized;
    },
    [session, cloudConfig]
  );

  const addContribution = useCallback(
    (goalId, contributionAmount) => {
      const delta = Number(contributionAmount);
      if (!Number.isFinite(delta) || delta <= 0) return null;

      let updatedGoal = null;
      setGoals((previous) =>
        previous.map((goal) => {
          if (goal.id !== goalId) return goal;
          updatedGoal = normalizeSavingsGoal({
            ...goal,
            currentAmount: Math.round((goal.currentAmount + delta) * 100) / 100,
          });
          upsertRemoteGoal(updatedGoal, session, cloudConfig).catch(() => {});
          return updatedGoal;
        })
      );
      return updatedGoal;
    },
    [session, cloudConfig]
  );

  const deleteGoal = useCallback(
    (goalId) => {
      setGoals((previous) => previous.filter((goal) => goal.id !== goalId));
      deleteRemoteGoal(goalId, session, cloudConfig).catch(() => {});
    },
    [session, cloudConfig]
  );

  const clearGoalsState = useCallback(() => {
    setGoals([]);
    hydratedUidRef.current = null;
    clearLocalGoals();
  }, []);

  return {
    goals,
    goalsSummary,
    saveGoal,
    addContribution,
    deleteGoal,
    clearGoalsState,
  };
}

function upsertById(list, nextItem, existingId) {
  if (!existingId) return [...list, nextItem];
  return list.map((entry) => {
    if (entry.id === existingId) return nextItem;
    return entry;
  });
}
