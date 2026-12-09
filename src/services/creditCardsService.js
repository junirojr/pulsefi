// @ts-check

import { STORAGE_KEYS } from '../domain/constants';
import { normalizeCreditCard } from '../domain/creditCards';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './storageService';
import {
  deleteSupabaseRow,
  fetchSupabaseTable,
  upsertSupabaseRow,
} from './supabaseRestClient';

/**
 * @typedef {import('./supabaseRestClient').SupabaseSession} SupabaseSession
 * @typedef {import('./supabaseRestClient').SupabaseCloudConfig} SupabaseCloudConfig
 */

/**
 * Hybrid localStorage + Supabase REST persistence for Wave 8 credit_cards table.
 */

export function loadLocalCreditCards() {
  const stored = readStorageJSON(STORAGE_KEYS.CREDIT_CARDS, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizeCreditCard);
}

/**
 * @param {any[]} cards
 */
export function saveLocalCreditCards(cards) {
  writeStorageJSON(STORAGE_KEYS.CREDIT_CARDS, cards);
}

export function clearLocalCreditCards() {
  removeStorageKey(STORAGE_KEYS.CREDIT_CARDS);
}

/**
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 */
export async function fetchRemoteCreditCards(session, cloudConfig) {
  return fetchSupabaseTable({
    table: 'credit_cards',
    order: 'created_at.asc',
    normalizer: normalizeCreditCard,
    session,
    cloudConfig,
    allowNotFound: true,
    errorMessage: 'Falha ao carregar cartões da nuvem.',
  });
}

/**
 * @param {any} card
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 */
export async function upsertRemoteCreditCard(card, session, cloudConfig) {
  await upsertSupabaseRow({
    table: 'credit_cards',
    payload: toSupabaseCreditCardRow(card, session?.uid),
    session,
    cloudConfig,
    allowNotFound: true,
    errorMessage: 'Falha ao sincronizar cartão na nuvem.',
  });
}

/**
 * @param {string} cardId
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 */
export async function deleteRemoteCreditCard(cardId, session, cloudConfig) {
  await deleteSupabaseRow({
    table: 'credit_cards',
    id: cardId,
    session,
    cloudConfig,
    allowNotFound: true,
    errorMessage: 'Falha ao remover cartão da nuvem.',
  });
}

/**
 * @param {any} card
 * @param {string | undefined} userId
 */
function toSupabaseCreditCardRow(card, userId) {
  return {
    id: card.id,
    user_id: userId,
    name: card.name,
    brand: card.brand,
    last_four: card.lastFour,
    credit_limit: card.creditLimit,
    closing_day: card.closingDay,
    due_day: card.dueDay,
    color: card.color,
    updated_at: new Date().toISOString(),
  };
}
