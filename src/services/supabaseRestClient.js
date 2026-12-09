// @ts-check

/**
 * Shared Supabase PostgREST client helpers for hybrid local + cloud services.
 * Enforces Explicit Flow Coding and centralizes auth headers & error handling.
 */

/**
 * @typedef {Object} SupabaseSession
 * @property {string} [provider]
 * @property {string} [token]
 * @property {string} [uid]
 */

/**
 * @typedef {Object} SupabaseCloudConfig
 * @property {string} [supabaseUrl]
 * @property {string} [supabaseAnonKey]
 */

/**
 * @param {string | undefined} url
 * @returns {string}
 */
export function trimTrailingSlashes(url) {
  return String(url || '').replace(/\/+$/, '');
}

/**
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 * @returns {boolean}
 */
export function canSyncToSupabase(session, cloudConfig) {
  return (
    Boolean(session) &&
    session?.provider === 'supabase' &&
    Boolean(session?.token) &&
    Boolean(session?.uid) &&
    Boolean(cloudConfig?.supabaseUrl) &&
    Boolean(cloudConfig?.supabaseAnonKey)
  );
}

/**
 * @param {SupabaseSession | null | undefined} session
 * @param {SupabaseCloudConfig | null | undefined} cloudConfig
 * @param {Record<string, string>} [extraHeaders]
 * @returns {Record<string, string>}
 */
export function buildSupabaseRestHeaders(session, cloudConfig, extraHeaders = {}) {
  return {
    apikey: String(cloudConfig?.supabaseAnonKey || ''),
    Authorization: `Bearer ${String(session?.token || '')}`,
    'Content-Type': 'application/json',
    ...extraHeaders,
  };
}

/**
 * @template T
 * @param {Object} params
 * @param {string} params.table
 * @param {string} [params.order]
 * @param {Record<string, string>} [params.queryParams]
 * @param {(row: any) => T} [params.normalizer]
 * @param {SupabaseSession | null | undefined} params.session
 * @param {SupabaseCloudConfig | null | undefined} params.cloudConfig
 * @param {boolean} [params.allowNotFound]
 * @param {boolean} [params.returnNullOnError]
 * @param {string} [params.errorMessage]
 * @returns {Promise<T[] | null>}
 */
export async function fetchSupabaseTable({
  table,
  order,
  queryParams,
  normalizer,
  session,
  cloudConfig,
  allowNotFound = false,
  returnNullOnError = false,
  errorMessage = `Falha ao carregar ${table} da nuvem.`,
}) {
  if (!canSyncToSupabase(session, cloudConfig)) return null;

  const baseUrl = trimTrailingSlashes(cloudConfig?.supabaseUrl);
  const searchParams = new URLSearchParams();
  searchParams.set('user_id', `eq.${String(session?.uid || '')}`);
  searchParams.set('select', '*');

  if (order) {
    searchParams.set('order', order);
  }

  if (queryParams) {
    for (const [key, value] of Object.entries(queryParams)) {
      searchParams.set(key, value);
    }
  }

  const response = await fetch(`${baseUrl}/rest/v1/${table}?${searchParams.toString()}`, {
    headers: buildSupabaseRestHeaders(session, cloudConfig),
  });

  if (allowNotFound && response.status === 404) return null;
  if (!response.ok) {
    if (returnNullOnError) return null;
    throw new Error(errorMessage);
  }

  const raw = await response.json();
  if (!Array.isArray(raw)) return [];
  if (!normalizer) return raw;
  return raw.map(normalizer);
}

/**
 * @param {Object} params
 * @param {string} params.table
 * @param {Record<string, any>} params.payload
 * @param {SupabaseSession | null | undefined} params.session
 * @param {SupabaseCloudConfig | null | undefined} params.cloudConfig
 * @param {boolean} [params.allowNotFound]
 * @param {boolean} [params.throwOnError]
 * @param {string} [params.errorMessage]
 * @returns {Promise<void>}
 */
export async function upsertSupabaseRow({
  table,
  payload,
  session,
  cloudConfig,
  allowNotFound = false,
  throwOnError = true,
  errorMessage = `Falha ao sincronizar ${table} na nuvem.`,
}) {
  if (!canSyncToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig?.supabaseUrl);
  const response = await fetch(`${baseUrl}/rest/v1/${table}`, {
    method: 'POST',
    headers: buildSupabaseRestHeaders(session, cloudConfig, {
      Prefer: 'resolution=merge-duplicates',
    }),
    body: JSON.stringify(payload),
  });

  if (allowNotFound && response.status === 404) return;
  if (!response.ok && throwOnError) {
    throw new Error(errorMessage);
  }
}

/**
 * @param {Object} params
 * @param {string} params.table
 * @param {Record<string, any>[]} params.rows
 * @param {SupabaseSession | null | undefined} params.session
 * @param {SupabaseCloudConfig | null | undefined} params.cloudConfig
 * @param {boolean} [params.allowNotFound]
 * @param {boolean} [params.throwOnError]
 * @param {string} [params.errorMessage]
 * @returns {Promise<void>}
 */
export async function upsertSupabaseRows({
  table,
  rows,
  session,
  cloudConfig,
  allowNotFound = false,
  throwOnError = true,
  errorMessage = `Falha ao sincronizar lote em ${table} na nuvem.`,
}) {
  if (!canSyncToSupabase(session, cloudConfig)) return;
  if (!Array.isArray(rows) || rows.length === 0) return;

  const baseUrl = trimTrailingSlashes(cloudConfig?.supabaseUrl);
  const response = await fetch(`${baseUrl}/rest/v1/${table}`, {
    method: 'POST',
    headers: buildSupabaseRestHeaders(session, cloudConfig, {
      Prefer: 'resolution=merge-duplicates',
    }),
    body: JSON.stringify(rows),
  });

  if (allowNotFound && response.status === 404) return;
  if (!response.ok && throwOnError) {
    throw new Error(errorMessage);
  }
}

/**
 * @param {Object} params
 * @param {string} params.table
 * @param {string} params.id
 * @param {SupabaseSession | null | undefined} params.session
 * @param {SupabaseCloudConfig | null | undefined} params.cloudConfig
 * @param {boolean} [params.allowNotFound]
 * @param {boolean} [params.throwOnError]
 * @param {string} [params.errorMessage]
 * @returns {Promise<void>}
 */
export async function deleteSupabaseRow({
  table,
  id,
  session,
  cloudConfig,
  allowNotFound = false,
  throwOnError = true,
  errorMessage = `Falha ao remover item de ${table} na nuvem.`,
}) {
  if (!canSyncToSupabase(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig?.supabaseUrl);
  const idFilter = encodeURIComponent(String(id || ''));
  const uidFilter = encodeURIComponent(String(session?.uid || ''));

  const response = await fetch(
    `${baseUrl}/rest/v1/${table}?id=eq.${idFilter}&user_id=eq.${uidFilter}`,
    {
      method: 'DELETE',
      headers: buildSupabaseRestHeaders(session, cloudConfig),
    }
  );

  if (allowNotFound && response.status === 404) return;
  if (!response.ok && throwOnError) {
    throw new Error(errorMessage);
  }
}
