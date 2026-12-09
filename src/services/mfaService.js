/**
 * Supabase Auth MFA (TOTP 2FA) REST client.
 * Uses official /auth/v1/factors endpoints without extra dependencies.
 */

export function canManageSupabaseMfa(session, cloudConfig) {
  return Boolean(
    session?.token &&
      cloudConfig?.provider === 'supabase' &&
      cloudConfig?.supabaseUrl &&
      cloudConfig?.supabaseAnonKey
  );
}

export function decodeJwtAal(token) {
  if (typeof token !== 'string' || !token) return 'aal1';
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[1]) return 'aal1';

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      '='
    );
    const jsonText =
      typeof atob === 'function'
        ? atob(padded)
        : Buffer.from(padded, 'base64').toString('utf8');
    const payload = JSON.parse(jsonText);
    return payload?.aal === 'aal2' ? 'aal2' : 'aal1';
  } catch {
    return 'aal1';
  }
}

export async function getVerifiedTotpFactor(session, cloudConfig) {
  try {
    const factors = await listMfaFactors(session, cloudConfig);
    return factors.find((factor) => factor?.status === 'verified') || null;
  } catch {
    return null;
  }
}

export async function listMfaFactors(session, cloudConfig) {
  if (!canManageSupabaseMfa(session, cloudConfig)) return [];

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const response = await fetch(`${baseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: buildAuthHeaders(session, cloudConfig),
  });

  if (!response.ok) {
    throw new Error('Não foi possível consultar o status do 2FA.');
  }

  const user = await response.json();
  const factors = Array.isArray(user?.factors) ? user.factors : [];
  return factors.filter((factor) => factor?.factor_type === 'totp');
}

export async function enrollTotpFactor(session, cloudConfig, friendlyName = 'PulseFi Authenticator') {
  if (!canManageSupabaseMfa(session, cloudConfig)) {
    throw new Error('Faça login com conta Supabase para ativar o 2FA.');
  }

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const response = await fetch(`${baseUrl}/auth/v1/factors`, {
    method: 'POST',
    headers: buildAuthHeaders(session, cloudConfig),
    body: JSON.stringify({
      factor_type: 'totp',
      friendly_name: friendlyName,
    }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      payload?.msg || payload?.message || 'Erro ao iniciar cadastro do 2FA.'
    );
  }

  return {
    factorId: payload.id,
    qrCode: payload?.totp?.qr_code || '',
    secret: payload?.totp?.secret || '',
    uri: payload?.totp?.uri || '',
  };
}

export async function verifyTotpFactor(session, cloudConfig, factorId, code) {
  if (!canManageSupabaseMfa(session, cloudConfig)) {
    throw new Error('Sessão Supabase inválida.');
  }

  const cleanCode = String(code || '').replace(/\D/g, '').slice(0, 6);
  if (cleanCode.length !== 6) {
    throw new Error('Digite o código de 6 dígitos do seu autenticador.');
  }

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const headers = buildAuthHeaders(session, cloudConfig);

  const challengeResp = await fetch(
    `${baseUrl}/auth/v1/factors/${encodeURIComponent(factorId)}/challenge`,
    { method: 'POST', headers, body: JSON.stringify({}) }
  );
  const challengeData = await challengeResp.json().catch(() => ({}));
  if (!challengeResp.ok || !challengeData?.id) {
    throw new Error(
      challengeData?.msg || 'Falha ao gerar desafio de verificação 2FA.'
    );
  }

  const verifyResp = await fetch(
    `${baseUrl}/auth/v1/factors/${encodeURIComponent(factorId)}/verify`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        challenge_id: challengeData.id,
        code: cleanCode,
      }),
    }
  );
  const verifyData = await verifyResp.json().catch(() => ({}));
  if (!verifyResp.ok) {
    throw new Error(
      verifyData?.msg || 'Código inválido. Verifique o relógio do celular e tente novamente.'
    );
  }

  return verifyData;
}

export async function unenrollMfaFactor(session, cloudConfig, factorId) {
  if (!canManageSupabaseMfa(session, cloudConfig)) return;

  const baseUrl = trimTrailingSlashes(cloudConfig.supabaseUrl);
  const response = await fetch(
    `${baseUrl}/auth/v1/factors/${encodeURIComponent(factorId)}`,
    {
      method: 'DELETE',
      headers: buildAuthHeaders(session, cloudConfig),
    }
  );

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    throw new Error(payload?.msg || 'Erro ao desativar o 2FA.');
  }
}

function buildAuthHeaders(session, cloudConfig) {
  return {
    apikey: cloudConfig.supabaseAnonKey,
    Authorization: `Bearer ${session.token}`,
    'Content-Type': 'application/json',
  };
}

function trimTrailingSlashes(url) {
  return String(url || '').replace(/\/+$/, '');
}
