// @ts-check

import { STORAGE_KEYS } from '../../domain/constants';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from '../storageService';

const PKCE_VERIFIER_STORAGE_KEY = 'pulsefi_oauth_pkce_verifier';

/**
 * @returns {boolean}
 */
export function isManagedCloudBuild() {
  const provider = import.meta.env.VITE_CLOUD_PROVIDER || 'local';
  const hasSupabaseEnv =
    provider === 'supabase' &&
    Boolean(import.meta.env.VITE_SUPABASE_URL) &&
    Boolean(import.meta.env.VITE_SUPABASE_ANON_KEY);
  if (hasSupabaseEnv) return true;

  const hasFirebaseEnv =
    provider === 'firebase' &&
    Boolean(import.meta.env.VITE_FIREBASE_API_KEY) &&
    Boolean(import.meta.env.VITE_FIREBASE_PROJECT_ID);
  return hasFirebaseEnv;
}

/**
 * @returns {{
 *   provider: string,
 *   firebaseApiKey: string,
 *   firebaseProjectId: string,
 *   supabaseUrl: string,
 *   supabaseAnonKey: string,
 * }}
 */
export function getInitialCloudConfig() {
  const envDefaults = {
    provider: import.meta.env.VITE_CLOUD_PROVIDER || 'local',
    firebaseApiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    firebaseProjectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
    supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
    supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
  };

  if (isManagedCloudBuild()) return envDefaults;

  const savedConfig = readStorageJSON(STORAGE_KEYS.CLOUD_CONFIG, null);
  if (!savedConfig) return envDefaults;
  return { ...envDefaults, ...savedConfig };
}

/**
 * @param {any} cloudConfig
 */
export function saveCloudConfig(cloudConfig) {
  writeStorageJSON(STORAGE_KEYS.CLOUD_CONFIG, cloudConfig);
}

/**
 * @returns {any}
 */
export function loadSavedSession() {
  return readStorageJSON(STORAGE_KEYS.AUTH_SESSION, null);
}

/**
 * @param {any} session
 */
export function saveSession(session) {
  if (!session) {
    removeStorageKey(STORAGE_KEYS.AUTH_SESSION);
    return;
  }
  writeStorageJSON(STORAGE_KEYS.AUTH_SESSION, session);
}

/**
 * Purges all user-scoped data from localStorage on sign-out so a subsequent
 * user on the same browser cannot see or inherit the previous account's data.
 */
export function clearAccountLocalStorage() {
  removeStorageKey(STORAGE_KEYS.SUBSCRIPTIONS);
  removeStorageKey(STORAGE_KEYS.CUSTOM_CATEGORIES);
  removeStorageKey(STORAGE_KEYS.MONTHLY_HISTORY);
  removeStorageKey(STORAGE_KEYS.EXPECTED_INCOMES);
  removeStorageKey(STORAGE_KEYS.PAYABLE_BILLS);
  removeStorageKey(STORAGE_KEYS.TRANSACTIONS);
  removeStorageKey(STORAGE_KEYS.COUNTERPARTIES);
  removeStorageKey(STORAGE_KEYS.DEBTS);
  removeStorageKey(STORAGE_KEYS.DEBT_INSTALLMENTS);
  removeStorageKey(STORAGE_KEYS.DEBT_ENTRIES);
  removeStorageKey(STORAGE_KEYS.SAVINGS_GOALS);
  removeStorageKey(STORAGE_KEYS.CATEGORIZATION_RULES);
  removeStorageKey(STORAGE_KEYS.DISMISSED_RECURRENCES);
  removeStorageKey(STORAGE_KEYS.INVESTMENTS);
  removeStorageKey(STORAGE_KEYS.INVESTMENT_MOVEMENTS);
  removeStorageKey(STORAGE_KEYS.INVESTMENT_TARGETS);
  removeStorageKey(STORAGE_KEYS.CREDIT_CARDS);
  removeStorageKey(STORAGE_KEYS.CATEGORY_BUDGETS);
  removeStorageKey(STORAGE_KEYS.CARD_INSTALLMENTS);
  removeStorageKey(STORAGE_KEYS.BANK_ACCOUNTS);
  removeStorageKey(STORAGE_KEYS.SHARED_EXPENSES);
  removeStorageKey(STORAGE_KEYS.USD_RATE);
  removeStorageKey(STORAGE_KEYS.MONTHLY_BUDGET);
  removeStorageKey(STORAGE_KEYS.ALERT_PREFS);
  removeStorageKey(STORAGE_KEYS.LAST_NOTIFIED);
  removeStorageKey(STORAGE_KEYS.AI_CONSENT);
  removeStorageKey(STORAGE_KEYS.AI_CATEGORY_CACHE);
}

/**
 * @param {string} verifier
 */
export function savePkceVerifier(verifier) {
  try {
    sessionStorage.setItem(PKCE_VERIFIER_STORAGE_KEY, verifier);
  } catch {
    // Ignore storage unavailability in restricted contexts
  }
}

/**
 * @returns {string}
 */
export function readPkceVerifier() {
  try {
    return sessionStorage.getItem(PKCE_VERIFIER_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function clearPkceVerifier() {
  try {
    sessionStorage.removeItem(PKCE_VERIFIER_STORAGE_KEY);
  } catch {
    // Ignore storage unavailability in restricted contexts
  }
}

/**
 * @param {string | undefined} rawUrl
 * @returns {string}
 */
export function trimTrailingSlashes(rawUrl) {
  return String(rawUrl || '').replace(/\/+$/, '');
}
