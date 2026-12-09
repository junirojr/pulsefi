import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildSupabaseRestHeaders,
  canSyncToSupabase,
  deleteSupabaseRow,
  fetchSupabaseTable,
  upsertSupabaseRow,
  upsertSupabaseRows,
} from '../supabaseRestClient';

const VALID_SESSION = {
  provider: 'supabase',
  token: 'jwt-token-123',
  uid: 'user-abc',
};

const VALID_CONFIG = {
  supabaseUrl: 'https://demo.supabase.co/',
  supabaseAnonKey: 'anon-key-xyz',
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('supabaseRestClient', () => {
  it('validates Supabase sync eligibility', () => {
    expect(canSyncToSupabase(VALID_SESSION, VALID_CONFIG)).toBe(true);
    expect(canSyncToSupabase({ ...VALID_SESSION, provider: 'local' }, VALID_CONFIG)).toBe(false);
    expect(canSyncToSupabase({ ...VALID_SESSION, token: '' }, VALID_CONFIG)).toBe(false);
    expect(canSyncToSupabase(VALID_SESSION, { supabaseUrl: '', supabaseAnonKey: 'k' })).toBe(false);
  });

  it('builds REST headers with apikey and Bearer token', () => {
    const headers = buildSupabaseRestHeaders(VALID_SESSION, VALID_CONFIG, {
      Prefer: 'resolution=merge-duplicates',
    });

    expect(headers).toEqual({
      apikey: 'anon-key-xyz',
      Authorization: 'Bearer jwt-token-123',
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    });
  });

  it('fetches, normalizes, and handles 404 when allowNotFound=true', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => [{ id: '1', name: 'Nubank' }],
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
      });
    vi.stubGlobal('fetch', fetchMock);

    const rows = await fetchSupabaseTable({
      table: 'credit_cards',
      order: 'created_at.asc',
      normalizer: (row) => ({ ...row, normalized: true }),
      session: VALID_SESSION,
      cloudConfig: VALID_CONFIG,
    });

    expect(rows).toEqual([{ id: '1', name: 'Nubank', normalized: true }]);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://demo.supabase.co/rest/v1/credit_cards?user_id=eq.user-abc&select=*&order=created_at.asc',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer jwt-token-123',
        }),
      })
    );

    const notFoundResult = await fetchSupabaseTable({
      table: 'credit_cards',
      session: VALID_SESSION,
      cloudConfig: VALID_CONFIG,
      allowNotFound: true,
    });
    expect(notFoundResult).toBeNull();
  });

  it('upserts single row, batch rows, and deletes row with encoded filters', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);

    await upsertSupabaseRow({
      table: 'credit_cards',
      payload: { id: 'c1', name: 'Inter' },
      session: VALID_SESSION,
      cloudConfig: VALID_CONFIG,
    });

    await upsertSupabaseRows({
      table: 'transactions',
      rows: [{ id: 't1' }, { id: 't2' }],
      session: VALID_SESSION,
      cloudConfig: VALID_CONFIG,
    });

    await deleteSupabaseRow({
      table: 'credit_cards',
      id: 'c1',
      session: VALID_SESSION,
      cloudConfig: VALID_CONFIG,
    });

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(fetchMock.mock.calls[1][1].body).toBe(JSON.stringify([{ id: 't1' }, { id: 't2' }]));
    expect(fetchMock.mock.calls[2][0]).toBe(
      'https://demo.supabase.co/rest/v1/credit_cards?id=eq.c1&user_id=eq.user-abc'
    );
    expect(fetchMock.mock.calls[2][1].method).toBe('DELETE');
  });
});
