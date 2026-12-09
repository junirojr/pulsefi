import {
  savePkceVerifier,
  saveSession,
  trimTrailingSlashes,
} from './cloudStorage';

export function resolveSupabaseDisplayName(supabaseUser) {
  const metaName =
    supabaseUser?.user_metadata?.display_name ||
    supabaseUser?.user_metadata?.full_name;
  if (typeof metaName === 'string' && metaName.trim().length > 0) {
    return metaName.trim().slice(0, 60);
  }
  return String(supabaseUser?.email || 'Usuário').split('@')[0];
}

export function buildSupabaseSession(authPayload) {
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

export const supabaseDriver = {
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
      `${window.location.origin}${window.location.pathname}?email_confirmed=1`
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
