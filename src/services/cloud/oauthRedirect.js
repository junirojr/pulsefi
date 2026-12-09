import {
  clearPkceVerifier,
  readPkceVerifier,
  trimTrailingSlashes,
} from './cloudStorage';
import {
  buildSupabaseSession,
  resolveSupabaseDisplayName,
} from './supabaseDriver';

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
