import { STORAGE_KEYS } from '../domain/constants';
import { readStorageJSON, writeStorageJSON } from './storageService';

/**
 * Configuração padrão lida de variáveis Vite (.env) no build,
 * podendo ser sobrescrita em runtime pelo modal de Nuvem.
 */
export function getInitialCloudConfig() {
  const envDefaults = {
    provider: import.meta.env.VITE_CLOUD_PROVIDER || 'local',
    firebaseApiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    firebaseProjectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
    supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
    supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
  };

  const saved = readStorageJSON(STORAGE_KEYS.CLOUD_CONFIG, null);
  return saved ? { ...envDefaults, ...saved } : envDefaults;
}

export function saveCloudConfig(config) {
  writeStorageJSON(STORAGE_KEYS.CLOUD_CONFIG, config);
}

export function loadSavedSession() {
  return readStorageJSON(STORAGE_KEYS.AUTH_SESSION, null);
}

export function saveSession(session) {
  if (!session) {
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
    } catch {
      // ignore
    }
    return;
  }
  writeStorageJSON(STORAGE_KEYS.AUTH_SESSION, session);
}

/**
 * Converte um valor JS simples para Firestore REST Value.
 */
function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') return { doubleValue: val };
  if (typeof val === 'string') return { stringValue: val };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

/**
 * Converte Firestore REST Value de volta para objeto JS.
 */
function fromFirestoreValue(fsVal) {
  if (!fsVal || 'nullValue' in fsVal) return null;
  if ('booleanValue' in fsVal) return fsVal.booleanValue;
  if ('integerValue' in fsVal) return Number(fsVal.integerValue);
  if ('doubleValue' in fsVal) return Number(fsVal.doubleValue);
  if ('stringValue' in fsVal) return fsVal.stringValue;
  if ('timestampValue' in fsVal) return fsVal.timestampValue;
  if ('arrayValue' in fsVal) {
    return (fsVal.arrayValue.values || []).map(fromFirestoreValue);
  }
  if ('mapValue' in fsVal) {
    const obj = {};
    for (const [k, v] of Object.entries(fsVal.mapValue.fields || {})) {
      obj[k] = fromFirestoreValue(v);
    }
    return obj;
  }
  return null;
}

/* ============================================================================
 * DRIVER 1: LOCAL SANDBOX (100% estático, zero chaves externas)
 * ========================================================================== */
const LOCAL_CLOUD_MIRROR_PREFIX = 'pulsefi_cloud_sandbox_';

const localDriver = {
  async signInWithEmail(email) {
    const cleanEmail = email.trim().toLowerCase();
    return {
      uid: `local_${btoa(cleanEmail).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}`,
      email: cleanEmail,
      displayName: cleanEmail.split('@')[0],
      provider: 'local',
      authMethod: 'email',
      token: 'sandbox-token',
    };
  },

  async signUpWithEmail(email) {
    return localDriver.signInWithEmail(email);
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
    writeStorageJSON(`${LOCAL_CLOUD_MIRROR_PREFIX}${session.uid}`, {
      ...snapshot,
      updatedAt: new Date().toISOString(),
    });
    return new Date().toISOString();
  },

  async pullState(session) {
    return readStorageJSON(`${LOCAL_CLOUD_MIRROR_PREFIX}${session.uid}`, null);
  },
};

/* ============================================================================
 * DRIVER 2: FIREBASE (Identity Toolkit REST + Firestore REST API)
 * ========================================================================== */
const firebaseDriver = {
  assertConfig(config) {
    if (!config.firebaseApiKey || !config.firebaseProjectId) {
      throw new Error(
        'Configure Firebase API Key e Project ID antes de conectar.'
      );
    }
  },

  async signInWithEmail(email, password, config) {
    firebaseDriver.assertConfig(config);
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(
        config.firebaseApiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || 'Falha no login Firebase.');
    }
    return {
      uid: data.localId,
      email: data.email,
      displayName: data.displayName || data.email.split('@')[0],
      provider: 'firebase',
      authMethod: 'email',
      token: data.idToken,
      refreshToken: data.refreshToken,
    };
  },

  async signUpWithEmail(email, password, config) {
    firebaseDriver.assertConfig(config);
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(
        config.firebaseApiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      }
    );
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || 'Falha no cadastro Firebase.');
    }
    return {
      uid: data.localId,
      email: data.email,
      displayName: data.email.split('@')[0],
      provider: 'firebase',
      authMethod: 'email',
      token: data.idToken,
      refreshToken: data.refreshToken,
    };
  },

  async signInWithGoogle() {
    throw new Error(
      'Login Google no Firebase requer OAuth Client ID / SDK Web configurado no console Firebase. Use E-mail/Senha ou Supabase OAuth.'
    );
  },

  async refreshTokenIfNeeded(session, config) {
    if (!session.refreshToken) return session;
    const res = await fetch(
      `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(
        config.firebaseApiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(
          session.refreshToken
        )}`,
      }
    );
    if (!res.ok) return session;
    const data = await res.json();
    const updated = {
      ...session,
      token: data.id_token,
      refreshToken: data.refresh_token || session.refreshToken,
    };
    saveSession(updated);
    return updated;
  },

  async pushState(session, snapshot, config) {
    firebaseDriver.assertConfig(config);
    const activeSession = await firebaseDriver.refreshTokenIfNeeded(session, config);
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      config.firebaseProjectId
    )}/databases/(default)/documents/users/${encodeURIComponent(
      activeSession.uid
    )}/pulsefi/state`;

    const updatedAt = new Date().toISOString();
    const res = await fetch(docUrl, {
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

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || 'Erro ao salvar estado no Firestore.');
    }
    return updatedAt;
  },

  async pullState(session, config) {
    firebaseDriver.assertConfig(config);
    const activeSession = await firebaseDriver.refreshTokenIfNeeded(session, config);
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      config.firebaseProjectId
    )}/databases/(default)/documents/users/${encodeURIComponent(
      activeSession.uid
    )}/pulsefi/state`;

    const res = await fetch(docUrl, {
      headers: { Authorization: `Bearer ${activeSession.token}` },
    });

    if (res.status === 404) return null;
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.error?.message || 'Erro ao ler estado no Firestore.');
    }

    const doc = await res.json();
    const fields = doc.fields || {};
    return {
      subscriptions: fromFirestoreValue(fields.subscriptions) || [],
      usdRate: fromFirestoreValue(fields.usdRate),
      monthlyBudget: fromFirestoreValue(fields.monthlyBudget),
      updatedAt: fromFirestoreValue(fields.updatedAt),
    };
  },
};

/* ============================================================================
 * DRIVER 3: SUPABASE (GoTrue Auth REST + PostgREST)
 * ========================================================================== */
const supabaseDriver = {
  assertConfig(config) {
    if (!config.supabaseUrl || !config.supabaseAnonKey) {
      throw new Error('Configure Supabase URL e Anon Key antes de conectar.');
    }
  },

  cleanUrl(url) {
    return url.replace(/\/+$/, '');
  },

  async signInWithEmail(email, password, config) {
    supabaseDriver.assertConfig(config);
    const base = supabaseDriver.cleanUrl(config.supabaseUrl);
    const res = await fetch(`${base}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.supabaseAnonKey,
      },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error_description || data?.msg || 'Falha no login Supabase.');
    }
    return {
      uid: data.user.id,
      email: data.user.email,
      displayName: data.user.email.split('@')[0],
      provider: 'supabase',
      authMethod: 'email',
      token: data.access_token,
      refreshToken: data.refresh_token,
    };
  },

  async signUpWithEmail(email, password, config) {
    supabaseDriver.assertConfig(config);
    const base = supabaseDriver.cleanUrl(config.supabaseUrl);
    const res = await fetch(`${base}/auth/v1/signup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.supabaseAnonKey,
      },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error_description || data?.msg || 'Falha no cadastro Supabase.');
    }
    if (!data.access_token) {
      throw new Error('Cadastro criado! Confirme seu e-mail para entrar.');
    }
    return {
      uid: data.user.id,
      email: data.user.email,
      displayName: data.user.email.split('@')[0],
      provider: 'supabase',
      authMethod: 'email',
      token: data.access_token,
      refreshToken: data.refresh_token,
    };
  },

  async signInWithGoogle(config) {
    supabaseDriver.assertConfig(config);
    const base = supabaseDriver.cleanUrl(config.supabaseUrl);
    const redirectTo = encodeURIComponent(window.location.href.split('#')[0]);
    window.location.assign(
      `${base}/auth/v1/authorize?provider=google&redirect_to=${redirectTo}`
    );
    return null;
  },

  async pushState(session, snapshot, config) {
    supabaseDriver.assertConfig(config);
    const base = supabaseDriver.cleanUrl(config.supabaseUrl);
    const updatedAt = new Date().toISOString();

    const res = await fetch(`${base}/rest/v1/pulsefi_states`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: config.supabaseAnonKey,
        Authorization: `Bearer ${session.token}`,
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        user_id: session.uid,
        subscriptions: snapshot.subscriptions,
        usd_rate: snapshot.usdRate,
        monthly_budget: snapshot.monthlyBudget,
        updated_at: updatedAt,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || 'Erro ao sincronizar com Supabase.');
    }
    return updatedAt;
  },

  async pullState(session, config) {
    supabaseDriver.assertConfig(config);
    const base = supabaseDriver.cleanUrl(config.supabaseUrl);
    const res = await fetch(
      `${base}/rest/v1/pulsefi_states?user_id=eq.${encodeURIComponent(
        session.uid
      )}&select=*`,
      {
        headers: {
          apikey: config.supabaseAnonKey,
          Authorization: `Bearer ${session.token}`,
        },
      }
    );

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err?.message || 'Erro ao buscar dados do Supabase.');
    }

    const rows = await res.json();
    const row = rows?.[0];
    if (!row) return null;

    return {
      subscriptions: row.subscriptions || [],
      usdRate: row.usd_rate,
      monthlyBudget: row.monthly_budget,
      updatedAt: row.updated_at,
    };
  },
};

const DRIVERS = {
  local: localDriver,
  firebase: firebaseDriver,
  supabase: supabaseDriver,
};

/**
 * Resolve sessão retornada por redirect OAuth do Supabase no hash da URL (`#access_token=...`).
 */
export async function consumeOAuthRedirectSession(config) {
  if (!window.location.hash.includes('access_token=')) return null;

  const params = new URLSearchParams(window.location.hash.slice(1));
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (!accessToken || !config.supabaseUrl || !config.supabaseAnonKey) return null;

  const base = supabaseDriver.cleanUrl(config.supabaseUrl);
  const res = await fetch(`${base}/auth/v1/user`, {
    headers: {
      apikey: config.supabaseAnonKey,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) return null;
  const user = await res.json();

  window.history.replaceState(
    null,
    '',
    window.location.pathname + window.location.search
  );

  return {
    uid: user.id,
    email: user.email,
    displayName: user.user_metadata?.full_name || user.email.split('@')[0],
    provider: 'supabase',
    authMethod: 'google',
    token: accessToken,
    refreshToken,
  };
}

export function getCloudDriver(providerId) {
  return DRIVERS[providerId] || localDriver;
}
