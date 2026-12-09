import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearLocalWave9Data,
  fetchRemoteWave9Bundle,
  loadLocalBankAccounts,
  saveLocalBankAccounts,
  upsertRemoteBankAccount,
} from '../wave9StorageService';

function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
}

describe('wave9StorageService', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('persists, normalizes, and clears local Wave 9 bank accounts', () => {
    saveLocalBankAccounts([
      {
        id: 'acc-1',
        name: 'Conta Principal',
        institution: 'Nubank',
        accountType: 'checking',
        balance: 2500,
        includeInEmergency: true,
      },
    ]);

    const loaded = loadLocalBankAccounts();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].name).toBe('Conta Principal');
    expect(loaded[0].balance).toBe(2500);

    clearLocalWave9Data();
    expect(loadLocalBankAccounts()).toEqual([]);
  });

  it('fetches remote Wave 9 bundle and upserts bank account via supabaseRestClient', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => [],
    });
    vi.stubGlobal('fetch', fetchMock);

    const session = { provider: 'supabase', token: 'tok', uid: 'u1' };
    const cloudConfig = {
      supabaseUrl: 'https://demo.supabase.co',
      supabaseAnonKey: 'anon',
    };

    const bundle = await fetchRemoteWave9Bundle(session, cloudConfig);
    expect(bundle).toEqual({
      installments: [],
      bankAccounts: [],
      sharedExpenses: [],
    });

    await upsertRemoteBankAccount(
      {
        id: 'acc-1',
        name: 'Reserva',
        institution: 'Itaú',
        accountType: 'savings',
        balance: 10000,
        includeInEmergency: true,
      },
      session,
      cloudConfig
    );

    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(fetchMock.mock.calls[3][0]).toBe(
      'https://demo.supabase.co/rest/v1/bank_accounts'
    );
  });
});
