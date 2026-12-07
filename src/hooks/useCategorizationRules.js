import { useState, useEffect, useCallback, useRef } from 'react';
import { generateClientUuid } from '../domain/monthlyCashflow';
import {
  normalizeCategorizationRule,
  sortCategorizationRules,
} from '../domain/categorizationRules';
import { canSyncCashflowToSupabase } from '../services/cashflowService';
import {
  clearLocalCategorizationRules,
  deleteRemoteCategorizationRule,
  fetchRemoteCategorizationRules,
  loadLocalCategorizationRules,
  saveLocalCategorizationRules,
  upsertRemoteCategorizationRule,
} from '../services/categorizationRulesService';

/**
 * Manages Wave 5 automatic categorization rules with hybrid local + Supabase sync.
 */
export function useCategorizationRules({ session, cloudConfig }) {
  const [rules, setRules] = useState(loadLocalCategorizationRules);

  const activeUidRef = useRef(session?.uid || null);
  const hydratedUidRef = useRef(null);

  useEffect(() => {
    activeUidRef.current = session?.uid || null;
    if (!session) {
      hydratedUidRef.current = null;
    }
  }, [session]);

  useEffect(() => {
    saveLocalCategorizationRules(rules);
  }, [rules]);

  useEffect(() => {
    if (!canSyncCashflowToSupabase(session, cloudConfig)) return;
    if (hydratedUidRef.current === session.uid) return;

    const requestedUid = session.uid;
    hydratedUidRef.current = requestedUid;

    fetchRemoteCategorizationRules(session, cloudConfig)
      .then((remoteList) => {
        if (!remoteList || activeUidRef.current !== requestedUid) return;
        if (remoteList.length > 0) {
          setRules(remoteList);
          return;
        }

        const localList = loadLocalCategorizationRules();
        for (const rule of localList) {
          upsertRemoteCategorizationRule(rule, session, cloudConfig).catch(
            () => {}
          );
        }
      })
      .catch(() => {});
  }, [session, cloudConfig]);

  const saveRule = useCallback(
    (draft, existingId = null) => {
      const normalized = normalizeCategorizationRule({
        ...draft,
        id: existingId || generateClientUuid(),
        createdAt: draft?.createdAt || new Date().toISOString(),
      });

      setRules((previous) =>
        sortCategorizationRules(upsertById(previous, normalized, existingId))
      );
      upsertRemoteCategorizationRule(normalized, session, cloudConfig).catch(
        () => {}
      );
      return normalized;
    },
    [session, cloudConfig]
  );

  const toggleRuleActive = useCallback(
    (ruleId) => {
      const targetRule = rules.find((rule) => rule.id === ruleId);
      if (!targetRule) return null;

      const updatedRule = normalizeCategorizationRule({
        ...targetRule,
        isActive: !targetRule.isActive,
      });

      setRules((previous) =>
        sortCategorizationRules(
          previous.map((rule) => {
            if (rule.id === ruleId) return updatedRule;
            return rule;
          })
        )
      );
      upsertRemoteCategorizationRule(updatedRule, session, cloudConfig).catch(
        () => {}
      );
      return updatedRule;
    },
    [rules, session, cloudConfig]
  );

  const deleteRule = useCallback(
    (ruleId) => {
      setRules((previous) => previous.filter((rule) => rule.id !== ruleId));
      deleteRemoteCategorizationRule(ruleId, session, cloudConfig).catch(
        () => {}
      );
    },
    [session, cloudConfig]
  );

  const clearRulesState = useCallback(() => {
    setRules([]);
    hydratedUidRef.current = null;
    clearLocalCategorizationRules();
  }, []);

  return {
    rules,
    saveRule,
    toggleRuleActive,
    deleteRule,
    clearRulesState,
  };
}

function upsertById(list, nextItem, existingId) {
  if (!existingId) return [...list, nextItem];
  return list.map((entry) => {
    if (entry.id === existingId) return nextItem;
    return entry;
  });
}
