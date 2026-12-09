import { STORAGE_KEYS } from '../domain/constants';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './storageService';

const LOCAL_CLOUD_MIRROR_PREFIX = 'pulsefi_cloud_sandbox_';
const PKCE_VERIFIER_STORAGE_KEY = 'pulsefi_oauth_pkce_verifier';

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

export function saveCloudConfig(cloudConfig) {
  writeStorageJSON(STORAGE_KEYS.CLOUD_CONFIG, cloudConfig);
}

export function loadSavedSession() {
  return readStorageJSON(STORAGE_KEYS.AUTH_SESSION, null);
}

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

export function inspectAuthRedirectStatus() {
  const searchParams = new URLSearchParams(window.location.search);
  const hashString = stripLeadingHash(window.location.hash);
  const hashParams = new URLSearchParams(hashString);

  const errorCode = hashParams.get('error') || searchParams.get('error');
  const errorDescription =
    hashParams.get('error_description') ||
    searchParams.get('error_description');

  if (errorCode) {
    cleanAuthUrlParams();
    return {
      kind: 'error',
      message:
        errorDescription ||
        'O link de confirmação expirou ou já foi utilizado. Tente entrar na sua conta.',
    };
  }

  const hashType = hashParams.get('type');
  const hasConfirmedFlag = searchParams.get('email_confirmed') === '1';
  const hasAccessToken = Boolean(hashParams.get('access_token'));

  if (hashType === 'signup' || hasConfirmedFlag) {
    if (!hasAccessToken) {
      cleanAuthUrlParams();
    }
    return {
      kind: 'email_confirmed',
      hasAccessToken,
    };
  }

  return { kind: 'none' };
}

export async function revokeSupabaseSession(session, cloudConfig) {
  if (
    session?.provider !== 'supabase' ||
    !session?.token ||
    !cloudConfig?.supabaseUrl ||
    !cloudConfig?.supabaseAnonKey
  ) {
    return;
  }

  try {
    const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
    await fetch(`${baseUrl}/auth/v1/logout`, {
      method: 'POST',
      headers: {
        apikey: cloudConfig.supabaseAnonKey,
        Authorization: `Bearer ${session.token}`,
      },
    });
  } catch {
    // Network errors must never block local sign-out cleanup.
  }
}

export async function consumeOAuthRedirectSession(cloudConfig) {
  const searchParams = new URLSearchParams(window.location.search);
  const authCode = searchParams.get('code');
  const hasSupabaseConfig =
    Boolean(cloudConfig.supabaseUrl) && Boolean(cloudConfig.supabaseAnonKey);

  if (authCode && hasSupabaseConfig) {
    const codeVerifier = readPkceVerifier();
    clearPkceVerifier();
    if (!codeVerifier) {
      cleanAuthUrlParams();
      return null;
    }

    const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
    const tokenResponse = await fetch(
      `${baseUrl}/auth/v1/token?grant_type=pkce`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: cloudConfig.supabaseAnonKey,
        },
        body: JSON.stringify({
          auth_code: authCode,
          code_verifier: codeVerifier,
        }),
      }
    );

    cleanAuthUrlParams();
    if (!tokenResponse.ok) return null;
    const tokenPayload = await tokenResponse.json();
    if (!tokenPayload?.access_token || !tokenPayload?.user) return null;

    return {
      ...buildSupabaseSession(tokenPayload),
      authMethod: 'google',
    };
  }

  if (!window.location.hash.includes('access_token=')) return null;

  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  const accessToken = hashParams.get('access_token');
  const refreshToken = hashParams.get('refresh_token');
  const redirectType = hashParams.get('type');
  const hasSupabaseCredentials =
    Boolean(accessToken) && hasSupabaseConfig;

  if (!hasSupabaseCredentials) return null;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const userResponse = await fetch(`${baseUrl}/auth/v1/user`, {
    headers: {
      apikey: cloudConfig.supabaseAnonKey,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!userResponse.ok) return null;
  const supabaseUser = await userResponse.json();

  cleanAuthUrlParams();

  return {
    uid: supabaseUser.id,
    email: supabaseUser.email,
    displayName: resolveSupabaseDisplayName(supabaseUser),
    provider: 'supabase',
    authMethod: resolveRedirectAuthMethod(redirectType),
    token: accessToken,
    refreshToken,
  };
}

export async function updateUserDisplayName(session, rawName, cloudConfig) {
  const cleanName = String(rawName || '').trim().slice(0, 60);
  if (cleanName.length < 2) {
    throw new Error('Digite um nome com pelo menos 2 caracteres.');
  }

  if (session?.provider === 'supabase') {
    supabaseDriver.assertConfig(cloudConfig);
    const response = await executeSupabaseAuthedFetch(
      session,
      cloudConfig,
      '/auth/v1/user',
      {
        method: 'PUT',
        extraHeaders: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: {
            display_name: cleanName,
            full_name: cleanName,
          },
        }),
      }
    );

    if (!response.ok) {
      const errorPayload = await response.json().catch(() => ({}));
      throw new Error(
        errorPayload?.msg ||
          errorPayload?.message ||
          'Erro ao atualizar nome na nuvem.'
      );
    }
  }

  return {
    ...session,
    displayName: cleanName,
  };
}

function resolveSupabaseDisplayName(supabaseUser) {
  const metaName =
    supabaseUser?.user_metadata?.display_name ||
    supabaseUser?.user_metadata?.full_name;
  if (typeof metaName === 'string' && metaName.trim().length > 0) {
    return metaName.trim().slice(0, 60);
  }
  return String(supabaseUser?.email || 'Usuário').split('@')[0];
}

function resolveRedirectAuthMethod(redirectType) {
  if (redirectType === 'signup') return 'email';
  return 'google';
}

function cleanAuthUrlParams() {
  const url = new URL(window.location.href);
  url.searchParams.delete('email_confirmed');
  url.searchParams.delete('error');
  url.searchParams.delete('error_description');
  url.searchParams.delete('code');
  url.hash = '';
  const nextSearch = url.searchParams.toString();
  const nextPath = buildCleanedUrlPath(url.pathname, nextSearch);
  window.history.replaceState(null, '', nextPath);
}

function buildCleanedUrlPath(pathname, searchString) {
  if (searchString) return `${pathname}?${searchString}`;
  return pathname;
}

function stripLeadingHash(rawHash) {
  if (rawHash && rawHash.startsWith('#')) return rawHash.slice(1);
  return '';
}

function buildEmailConfirmationRedirectUrl() {
  return `${window.location.origin}${window.location.pathname}?email_confirmed=1`;
}

export function getCloudDriver(providerId) {
  return CLOUD_DRIVERS[providerId] || localSandboxDriver;
}

/* ============================================================================
 * Pluggable Cloud Drivers (Local Sandbox, Firebase REST, Supabase REST)
 * ========================================================================== */

const localSandboxDriver = {
  async signInWithEmail(email) {
    const normalizedEmail = email.trim().toLowerCase();
    const encodedId = btoa(normalizedEmail).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
    return {
      uid: `local_${encodedId}`,
      email: normalizedEmail,
      displayName: normalizedEmail.split('@')[0],
      provider: 'local',
      authMethod: 'email',
      token: 'sandbox-token',
    };
  },

  async signUpWithEmail(email) {
    return localSandboxDriver.signInWithEmail(email);
  },

  async signInWithGoogle() {
    return {
      uid: 'local_google_demo',
      email: 'conta.demo@gmail.com',
      displayName: 'Usuário Google (Sandbox)',
      provider: 'local',
      authMethod: 'google',
      token: 'sandbox-google-token',
    };
  },

  async pushState(session, snapshot) {
    const updatedAt = new Date().toISOString();
    writeStorageJSON(`${LOCAL_CLOUD_MIRROR_PREFIX}${session.uid}`, {
      ...snapshot,
      updatedAt,
    });
    return updatedAt;
  },

  async pullState(session) {
    return readStorageJSON(`${LOCAL_CLOUD_MIRROR_PREFIX}${session.uid}`, null);
  },

  async deleteAccountData(session) {
    removeStorageKey(`${LOCAL_CLOUD_MIRROR_PREFIX}${session.uid}`);
    return { deletedAuthAccount: true };
  },
};

const firebaseDriver = {
  assertConfig(cloudConfig) {
    const isConfigured =
      Boolean(cloudConfig.firebaseApiKey) && Boolean(cloudConfig.firebaseProjectId);
    if (!isConfigured) {
      throw new Error('Configure Firebase API Key e Project ID antes de conectar.');
    }
  },

  async signInWithEmail(email, password, cloudConfig) {
    firebaseDriver.assertConfig(cloudConfig);
    return executeFirebaseAuthRequest(
      'signInWithPassword',
      email,
      password,
      cloudConfig.firebaseApiKey,
      'Falha no login Firebase.'
    );
  },

  async signUpWithEmail(email, password, cloudConfig) {
    firebaseDriver.assertConfig(cloudConfig);
    return executeFirebaseAuthRequest(
      'signUp',
      email,
      password,
      cloudConfig.firebaseApiKey,
      'Falha no cadastro Firebase.'
    );
  },

  async signInWithGoogle() {
    throw new Error(
      'Login Google no Firebase requer OAuth Client ID no console. Use E-mail/Senha ou Supabase OAuth.'
    );
  },

  async pushState(session, snapshot, cloudConfig) {
    firebaseDriver.assertConfig(cloudConfig);
    const activeSession = await refreshFirebaseTokenIfPresent(session, cloudConfig);
    const documentUrl = buildFirestoreStateUrl(
      cloudConfig.firebaseProjectId,
      activeSession.uid
    );
    const updatedAt = new Date().toISOString();

    const patchResponse = await fetch(documentUrl, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${activeSession.token}`,
      },
      body: JSON.stringify({
        fields: {
          subscriptions: toFirestoreValue(snapshot.subscriptions),
          usdRate: toFirestoreValue(snapshot.usdRate),
          monthlyBudget: toFirestoreValue(snapshot.monthlyBudget),
          updatedAt: toFirestoreValue(updatedAt),
        },
      }),
    });

    if (!patchResponse.ok) {
      const errorPayload = await patchResponse.json().catch(() => ({}));
      throw new Error(
        errorPayload?.error?.message || 'Erro ao salvar estado no Firestore.'
      );
    }

    return updatedAt;
  },

  async pullState(session, cloudConfig) {
    firebaseDriver.assertConfig(cloudConfig);
    const activeSession = await refreshFirebaseTokenIfPresent(session, cloudConfig);
    const documentUrl = buildFirestoreStateUrl(
      cloudConfig.firebaseProjectId,
      activeSession.uid
    );

    const getResponse = await fetch(documentUrl, {
      headers: { Authorization: `Bearer ${activeSession.token}` },
    });

    if (getResponse.status === 404) return null;
    if (!getResponse.ok) {
      const errorPayload = await getResponse.json().catch(() => ({}));
      throw new Error(
        errorPayload?.error?.message || 'Erro ao ler estado no Firestore.'
      );
    }

    const firestoreDocument = await getResponse.json();
    const fields = firestoreDocument.fields || {};

    return {
      subscriptions: fromFirestoreValue(fields.subscriptions) || [],
      usdRate: fromFirestoreValue(fields.usdRate),
      monthlyBudget: fromFirestoreValue(fields.monthlyBudget),
      updatedAt: fromFirestoreValue(fields.updatedAt),
    };
  },

  async deleteAccountData(session, cloudConfig) {
    firebaseDriver.assertConfig(cloudConfig);
    const activeSession = await refreshFirebaseTokenIfPresent(session, cloudConfig);
    const documentUrl = buildFirestoreStateUrl(
      cloudConfig.firebaseProjectId,
      activeSession.uid
    );

    await fetch(documentUrl, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${activeSession.token}` },
    });

    const deleteAccountResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${encodeURIComponent(
        cloudConfig.firebaseApiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: activeSession.token }),
      }
    );

    return { deletedAuthAccount: deleteAccountResponse.ok };
  },
};

const supabaseDriver = {
  assertConfig(cloudConfig) {
    const isConfigured =
      Boolean(cloudConfig.supabaseUrl) && Boolean(cloudConfig.supabaseAnonKey);
    if (!isConfigured) {
      throw new Error('Configure Supabase URL e Anon Key antes de conectar.');
    }
  },

  async signInWithEmail(email, password, cloudConfig) {
    supabaseDriver.assertConfig(cloudConfig);
    const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
    const authResponse = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cloudConfig.supabaseAnonKey,
      },
      body: JSON.stringify({ email, password }),
    });

    const authPayload = await authResponse.json();
    if (!authResponse.ok) {
      throw new Error(
        authPayload?.error_description || authPayload?.msg || 'Falha no login Supabase.'
      );
    }

    return buildSupabaseSession(authPayload);
  },

  async signUpWithEmail(email, password, cloudConfig) {
    supabaseDriver.assertConfig(cloudConfig);
    const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
    const emailRedirectUrl = encodeURIComponent(
      buildEmailConfirmationRedirectUrl()
    );
    const signupResponse = await fetch(
      `${baseUrl}/auth/v1/signup?redirect_to=${emailRedirectUrl}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: cloudConfig.supabaseAnonKey,
        },
        body: JSON.stringify({ email, password }),
      }
    );

    const signupPayload = await signupResponse.json();
    if (!signupResponse.ok) {
      throw new Error(
        signupPayload?.error_description ||
          signupPayload?.msg ||
          'Falha no cadastro Supabase.'
      );
    }

    if (!signupPayload.access_token) {
      throw new Error('Cadastro criado! Confirme seu e-mail para entrar.');
    }

    return buildSupabaseSession(signupPayload);
  },

  async signInWithGoogle(cloudConfig) {
    supabaseDriver.assertConfig(cloudConfig);
    const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
    const redirectTarget = encodeURIComponent(window.location.href.split('#')[0]);
    const { verifier, challenge } = await generatePkcePair();
    savePkceVerifier(verifier);
    window.location.assign(
      `${baseUrl}/auth/v1/authorize?provider=google&redirect_to=${redirectTarget}&code_challenge=${encodeURIComponent(
        challenge
      )}&code_challenge_method=s256`
    );
    return null;
  },

  async pushState(session, snapshot, cloudConfig) {
    supabaseDriver.assertConfig(cloudConfig);
    const updatedAt = new Date().toISOString();
    const requestPayload = {
      user_id: session.uid,
      subscriptions: snapshot.subscriptions,
      usd_rate: snapshot.usdRate,
      monthly_budget: snapshot.monthlyBudget,
      updated_at: updatedAt,
    };

    const upsertResponse = await executeSupabaseAuthedFetch(
      session,
      cloudConfig,
      '/rest/v1/pulsefi_states',
      {
        method: 'POST',
        extraHeaders: {
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify(requestPayload),
      }
    );

    if (!upsertResponse.ok) {
      const errorPayload = await upsertResponse.json().catch(() => ({}));
      throw new Error(errorPayload?.message || 'Erro ao sincronizar com Supabase.');
    }

    return updatedAt;
  },

  async pullState(session, cloudConfig) {
    supabaseDriver.assertConfig(cloudConfig);
    const queryPath = `/rest/v1/pulsefi_states?user_id=eq.${encodeURIComponent(
      session.uid
    )}&select=*`;

    const selectResponse = await executeSupabaseAuthedFetch(
      session,
      cloudConfig,
      queryPath,
      { method: 'GET' }
    );

    if (!selectResponse.ok) {
      const errorPayload = await selectResponse.json().catch(() => ({}));
      throw new Error(errorPayload?.message || 'Erro ao buscar dados do Supabase.');
    }

    const stateRows = await selectResponse.json();
    const stateRow = stateRows?.[0];
    if (!stateRow) return null;

    return {
      subscriptions: stateRow.subscriptions || [],
      usdRate: stateRow.usd_rate,
      monthlyBudget: stateRow.monthly_budget,
      updatedAt: stateRow.updated_at,
    };
  },

  async deleteAccountData(session, cloudConfig) {
    supabaseDriver.assertConfig(cloudConfig);
    const deleteStatePath = `/rest/v1/pulsefi_states?user_id=eq.${encodeURIComponent(
      session.uid
    )}`;

    const deleteStateResponse = await executeSupabaseAuthedFetch(
      session,
      cloudConfig,
      deleteStatePath,
      { method: 'DELETE' }
    );

    if (!deleteStateResponse.ok) {
      throw new Error('Erro ao excluir seus dados na nuvem.');
    }

    const rpcResponse = await executeSupabaseAuthedFetch(
      session,
      cloudConfig,
      '/rest/v1/rpc/delete_own_account',
      {
        method: 'POST',
        extraHeaders: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      }
    );

    return { deletedAuthAccount: rpcResponse.ok };
  },
};

const CLOUD_DRIVERS = {
  local: localSandboxDriver,
  firebase: firebaseDriver,
  supabase: supabaseDriver,
};

/* ============================================================================
 * Internal serialization and transport helpers
 * ========================================================================== */

function trimTrailingSlashes(rawUrl) {
  return rawUrl.replace(/\/+$/, '');
}

function savePkceVerifier(verifier) {
  try {
    sessionStorage.setItem(PKCE_VERIFIER_STORAGE_KEY, verifier);
  } catch {
    // Ignore storage unavailability in restricted contexts
  }
}

function readPkceVerifier() {
  try {
    return sessionStorage.getItem(PKCE_VERIFIER_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function clearPkceVerifier() {
  try {
    sessionStorage.removeItem(PKCE_VERIFIER_STORAGE_KEY);
  } catch {
    // Ignore storage unavailability in restricted contexts
  }
}

async function generatePkcePair() {
  const randomBytes = new Uint8Array(32);
  crypto.getRandomValues(randomBytes);
  const verifier = encodeBase64Url(randomBytes);
  const encodedVerifier = new TextEncoder().encode(verifier);
  const digestBuffer = await crypto.subtle.digest('SHA-256', encodedVerifier);
  const challenge = encodeBase64Url(new Uint8Array(digestBuffer));
  return { verifier, challenge };
}

function encodeBase64Url(bytes) {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function buildSupabaseSession(authPayload) {
  return {
    uid: authPayload.user.id,
    email: authPayload.user.email,
    displayName: resolveSupabaseDisplayName(authPayload.user),
    provider: 'supabase',
    authMethod: 'email',
    token: authPayload.access_token,
    refreshToken: authPayload.refresh_token,
  };
}

async function executeSupabaseAuthedFetch(session, cloudConfig, path, options) {
  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const fullUrl = `${baseUrl}${path}`;

  const firstResponse = await fetch(fullUrl, {
    method: options.method || 'GET',
    headers: {
      apikey: cloudConfig.supabaseAnonKey,
      Authorization: `Bearer ${session.token}`,
      ...(options.extraHeaders || {}),
    },
    body: options.body,
  });

  if (firstResponse.status !== 401) return firstResponse;

  const refreshedSession = await refreshSupabaseToken(session, cloudConfig);
  if (!refreshedSession) return firstResponse;

  return fetch(fullUrl, {
    method: options.method || 'GET',
    headers: {
      apikey: cloudConfig.supabaseAnonKey,
      Authorization: `Bearer ${refreshedSession.token}`,
      ...(options.extraHeaders || {}),
    },
    body: options.body,
  });
}

async function refreshSupabaseToken(session, cloudConfig) {
  if (!session.refreshToken) return null;
  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);

  const refreshResponse = await fetch(
    `${baseUrl}/auth/v1/token?grant_type=refresh_token`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cloudConfig.supabaseAnonKey,
      },
      body: JSON.stringify({ refresh_token: session.refreshToken }),
    }
  );

  if (!refreshResponse.ok) return null;
  const refreshedPayload = await refreshResponse.json();
  if (!refreshedPayload.access_token) return null;

  const updatedSession = {
    ...session,
    token: refreshedPayload.access_token,
    refreshToken: refreshedPayload.refresh_token || session.refreshToken,
  };
  saveSession(updatedSession);
  return updatedSession;
}

function buildFirestoreStateUrl(projectId, userId) {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents/users/${encodeURIComponent(userId)}/pulsefi/state`;
}

async function executeFirebaseAuthRequest(
  operation,
  email,
  password,
  apiKey,
  fallbackErrorMessage
) {
  const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:${operation}?key=${encodeURIComponent(
    apiKey
  )}`;
  const authResponse = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });

  const authPayload = await authResponse.json();
  if (!authResponse.ok) {
    throw new Error(authPayload?.error?.message || fallbackErrorMessage);
  }

  return {
    uid: authPayload.localId,
    email: authPayload.email,
    displayName: authPayload.displayName || authPayload.email.split('@')[0],
    provider: 'firebase',
    authMethod: 'email',
    token: authPayload.idToken,
    refreshToken: authPayload.refreshToken,
  };
}

async function refreshFirebaseTokenIfPresent(session, cloudConfig) {
  if (!session.refreshToken) return session;

  const tokenResponse = await fetch(
    `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(
      cloudConfig.firebaseApiKey
    )}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(
        session.refreshToken
      )}`,
    }
  );

  if (!tokenResponse.ok) return session;

  const tokenPayload = await tokenResponse.json();
  const refreshedSession = {
    ...session,
    token: tokenPayload.id_token,
    refreshToken: tokenPayload.refresh_token || session.refreshToken,
  };
  saveSession(refreshedSession);
  return refreshedSession;
}

function toFirestoreValue(plainValue) {
  const isNullish = plainValue === null || plainValue === undefined;
  if (isNullish) return { nullValue: null };
  if (typeof plainValue === 'boolean') return { booleanValue: plainValue };
  if (typeof plainValue === 'number') return { doubleValue: plainValue };
  if (typeof plainValue === 'string') return { stringValue: plainValue };
  if (Array.isArray(plainValue)) {
    return { arrayValue: { values: plainValue.map(toFirestoreValue) } };
  }
  if (typeof plainValue === 'object') {
    const mappedFields = {};
    for (const [fieldKey, fieldVal] of Object.entries(plainValue)) {
      mappedFields[fieldKey] = toFirestoreValue(fieldVal);
    }
    return { mapValue: { fields: mappedFields } };
  }
  return { stringValue: String(plainValue) };
}

function fromFirestoreValue(firestoreValue) {
  if (!firestoreValue || 'nullValue' in firestoreValue) return null;
  if ('booleanValue' in firestoreValue) return firestoreValue.booleanValue;
  if ('integerValue' in firestoreValue) return Number(firestoreValue.integerValue);
  if ('doubleValue' in firestoreValue) return Number(firestoreValue.doubleValue);
  if ('stringValue' in firestoreValue) return firestoreValue.stringValue;
  if ('timestampValue' in firestoreValue) return firestoreValue.timestampValue;
  if ('arrayValue' in firestoreValue) {
    return (firestoreValue.arrayValue.values || []).map(fromFirestoreValue);
  }
  if ('mapValue' in firestoreValue) {
    const plainObject = {};
    for (const [fieldKey, fieldVal] of Object.entries(
      firestoreValue.mapValue.fields || {}
    )) {
      plainObject[fieldKey] = fromFirestoreValue(fieldVal);
    }
    return plainObject;
  }
  return null;
}
