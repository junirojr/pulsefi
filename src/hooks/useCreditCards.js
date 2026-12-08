import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  buildCreditCardsOverview,
  normalizeCreditCard,
} from '../domain/creditCards';
import { generateClientUuid } from '../domain/monthlyCashflow';
import { canSyncCashflowToSupabase } from '../services/cashflowService';
import {
  clearLocalCreditCards,
  deleteRemoteCreditCard,
  fetchRemoteCreditCards,
  loadLocalCreditCards,
  saveLocalCreditCards,
  upsertRemoteCreditCard,
} from '../services/creditCardsService';
import { trackSyncOperation } from '../services/syncStatusStore';

/**
 * Manages Wave 8 credit cards state, invoice usage aggregation, and cloud sync.
 */
export function useCreditCards({
  session,
  cloudConfig,
  selectedMonth,
  transactions = [],
  subscriptions = [],
  cardInstallments = [],
  usdRate = 5.8,
}) {
  const [cards, setCards] = useState(loadLocalCreditCards);
  const activeUidRef = useRef(session?.uid || null);
  const hydratedUidRef = useRef(null);

  useEffect(() => {
    activeUidRef.current = session?.uid || null;
    if (!session) {
      hydratedUidRef.current = null;
    }
  }, [session]);

  useEffect(() => {
    saveLocalCreditCards(cards);
  }, [cards]);

  useEffect(() => {
    if (!canSyncCashflowToSupabase(session, cloudConfig)) return;
    if (hydratedUidRef.current === session.uid) return;

    const requestedUid = session.uid;
    hydratedUidRef.current = requestedUid;

    fetchRemoteCreditCards(session, cloudConfig)
      .then((remoteCards) => {
        if (!remoteCards || activeUidRef.current !== requestedUid) return;
        if (remoteCards.length > 0) {
          setCards(remoteCards);
          return;
        }
        const localCards = loadLocalCreditCards();
        for (const card of localCards) {
          trackSyncOperation(
            `cartão ${card.name}`,
            () => upsertRemoteCreditCard(card, session, cloudConfig),
            `card_${card.id}`
          );
        }
      })
      .catch(() => {});
  }, [session, cloudConfig]);

  const overview = useMemo(
    () =>
      buildCreditCardsOverview({
        cards,
        selectedMonth,
        transactions,
        subscriptions,
        cardInstallments,
        usdRate,
      }),
    [cards, selectedMonth, transactions, subscriptions, cardInstallments, usdRate]
  );

  const saveCard = useCallback(
    (draft, existingId = null) => {
      const normalized = normalizeCreditCard({
        ...draft,
        id: existingId || generateClientUuid(),
      });

      setCards((previous) => upsertById(previous, normalized, existingId));
      trackSyncOperation(
        `cartão ${normalized.name}`,
        () => upsertRemoteCreditCard(normalized, session, cloudConfig),
        `card_${normalized.id}`
      );
      return normalized;
    },
    [session, cloudConfig]
  );

  const deleteCard = useCallback(
    (cardId) => {
      setCards((previous) => previous.filter((item) => item.id !== cardId));
      trackSyncOperation(
        'remover cartão',
        () => deleteRemoteCreditCard(cardId, session, cloudConfig),
        `card_del_${cardId}`
      );
    },
    [session, cloudConfig]
  );

  const resetAllCreditCards = useCallback(() => {
    setCards([]);
    clearLocalCreditCards();
  }, []);

  return {
    cards,
    overview,
    saveCard,
    deleteCard,
    resetAllCreditCards,
  };
}

function upsertById(list, item, existingId) {
  if (!existingId) {
    return [...list, item];
  }
  const exists = list.some((entry) => entry.id === existingId);
  if (!exists) {
    return [...list, item];
  }
  return list.map((entry) => {
    if (entry.id === existingId) return item;
    return entry;
  });
}
