import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '../../domain/constants';
import {
  clearAccountLocalStorage,
  getCloudDriver,
  loadSavedSession,
  saveSession,
} from '../cloudSyncService';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}

describe('cloudSyncService', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  it('saves, loads, and clears auth session in localStorage', () => {
    const session = { uid: 'u1', provider: 'local', token: 'tok' };
    saveSession(session);
    expect(loadSavedSession()).toEqual(session);

    saveSession(null);
    expect(loadSavedSession()).toBeNull();
  });

  it('purges all account-scoped keys on clearAccountLocalStorage()', () => {
    localStorage.setItem(STORAGE_KEYS.SUBSCRIPTIONS, '[]');
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, '[]');
    localStorage.setItem(STORAGE_KEYS.CREDIT_CARDS, '[]');
    localStorage.setItem(STORAGE_KEYS.BANK_ACCOUNTS, '[]');
    localStorage.setItem(STORAGE_KEYS.AI_CATEGORY_CACHE, '{}');

    clearAccountLocalStorage();

    expect(localStorage.getItem(STORAGE_KEYS.SUBSCRIPTIONS)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.TRANSACTIONS)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.CREDIT_CARDS)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.BANK_ACCOUNTS)).toBeNull();
    expect(localStorage.getItem(STORAGE_KEYS.AI_CATEGORY_CACHE)).toBeNull();
  });

  it('supports localSandboxDriver sign-in, pushState, pullState, and deleteAccountData', async () => {
    const driver = getCloudDriver('local');
    const session = await driver.signInWithEmail('User@Example.com');

    expect(session.provider).toBe('local');
    expect(session.email).toBe('user@example.com');

    await driver.pushState(session, {
      subscriptions: [{ id: 's1', name: 'Netflix' }],
      usdRate: 5.5,
      monthlyBudget: 500,
    });

    const pulled = await driver.pullState(session);
    expect(pulled.subscriptions).toHaveLength(1);
    expect(pulled.usdRate).toBe(5.5);

    const deleted = await driver.deleteAccountData(session);
    expect(deleted.deletedAuthAccount).toBe(true);
    expect(await driver.pullState(session)).toBeNull();
  });
});
