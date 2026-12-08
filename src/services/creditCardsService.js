import { STORAGE_KEYS } from '../domain/constants';
import { normalizeCreditCard } from '../domain/creditCards';
import { canSyncCashflowToSupabase } from './cashflowService';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './storageService';

/**
 * Hybrid localStorage + Supabase REST persistence for Wave 8 credit_cards table.
 */

export function loadLocalCreditCards() {
  const stored = readStorageJSON(STORAGE_KEYS.CREDIT_CARDS, []);
  if (!Array.isArray(stored)) return [];
  return stored.map(normalizeCreditCard);
}

export function saveLocalCreditCards(cards) {
  writeStorageJSON(STORAGE_KEYS.CREDIT_CARDS, cards);
}

export function clearLocalCreditCards() {
  removeStorageKey(STORAGE_KEYS.CREDIT_CARDS);
}

export async function fetchRemoteCreditCards(session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return null;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const uidFilter = encodeURIComponent(session.uid);

  const response = await fetch(
    `${baseUrl}/rest/v1/credit_cards?user_id=eq.${uidFilter}&select=*&order=created_at.asc`,
    { headers }
  );

  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error('Falha ao carregar cartões da nuvem.');
  }

  const raw = await response.json();
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeCreditCard);
}

export async function upsertRemoteCreditCard(card, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = {
    ...buildSupabaseHeaders(session, cloudConfig),
    Prefer: 'resolution=merge-duplicates',
  };

  const response = await fetch(`${baseUrl}/rest/v1/credit_cards`, {
    method: 'POST',
    headers,
    body: JSON.stringify(toSupabaseCreditCardRow(card, session.uid)),
  });

  if (response.status === 404) return;
  if (!response.ok) {
    throw new Error('Falha ao sincronizar cartão na nuvem.');
  }
}

export async function deleteRemoteCreditCard(cardId, session, cloudConfig) {
  if (!canSyncCashflowToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildSupabaseHeaders(session, cloudConfig);
  const idFilter = encodeURIComponent(cardId);
  const uidFilter = encodeURIComponent(session.uid);

  const response = await fetch(
    `${baseUrl}/rest/v1/credit_cards?id=eq.${idFilter}&user_id=eq.${uidFilter}`,
    { method: 'DELETE', headers }
  );

  if (response.status === 404) return;
  if (!response.ok) {
    throw new Error('Falha ao remover cartão da nuvem.');
  }
}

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
    notes: card.notes,
    updated_at: new Date().toISOString(),
  };
}

function buildSupabaseHeaders(session, cloudConfig) {
  return {
    apikey: cloudConfig.supabaseAnonKey,
    Authorization: `Bearer ${session.accessToken}`,
    'Content-Type': 'application/json',
  };
}

function trimTrailingSlashes(url) {
  return String(url || '').replace(/\/+$/, '');
}
