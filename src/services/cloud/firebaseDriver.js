import { saveSession } from './cloudStorage';

export const firebaseDriver = {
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
