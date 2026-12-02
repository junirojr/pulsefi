import { useState, useEffect, useCallback, useRef } from 'react';
import {
  consumeOAuthRedirectSession,
  getCloudDriver,
  getInitialCloudConfig,
  loadSavedSession,
  saveCloudConfig,
  saveSession,
} from '../services/cloudSyncService';

/**
 * Hook de autenticação híbrida e sincronização em nuvem plugável
 * (Local Sandbox, Firebase ou Supabase), preservando funcionamento offline.
 */
export function useCloudAuthSync({
  subscriptions,
  usdRate,
  monthlyBudget,
  onApplyRemoteState,
}) {
  const [cloudConfig, setCloudConfig] = useState(getInitialCloudConfig);
  const [session, setSession] = useState(loadSavedSession);
  const [syncStatus, setSyncStatus] = useState(() =>
    loadSavedSession() ? 'synced' : 'local'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  const skipNextAutoSyncRef = useRef(false);
  const debounceTimerRef = useRef(null);

  const hydrateFromRemote = useCallback(
    async (activeSession, activeConfig) => {
      const driver = getCloudDriver(activeSession.provider);
      setSyncStatus('syncing');
      const remote = await driver.pullState(activeSession, activeConfig);

      if (remote && Array.isArray(remote.subscriptions) && remote.subscriptions.length > 0) {
        skipNextAutoSyncRef.current = true;
        onApplyRemoteState(remote);
        setLastSyncedAt(remote.updatedAt || new Date().toISOString());
        setSyncStatus('synced');
        return 'pulled';
      }

      const pushedAt = await driver.pushState(
        activeSession,
        { subscriptions, usdRate, monthlyBudget },
        activeConfig
      );
      setLastSyncedAt(pushedAt);
      setSyncStatus('synced');
      return 'pushed';
    },
    [subscriptions, usdRate, monthlyBudget, onApplyRemoteState]
  );

  // Trata retorno de OAuth (ex: Supabase Google login)
  useEffect(() => {
    consumeOAuthRedirectSession(cloudConfig)
      .then((oauthSession) => {
        if (!oauthSession) return;
        setSession(oauthSession);
        saveSession(oauthSession);
        return hydrateFromRemote(oauthSession, cloudConfig);
      })
      .catch(() => {
        setSyncStatus('error');
      });
    // Executa apenas na montagem inicial para capturar hash OAuth
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-sync com debounce quando logado
  useEffect(() => {
    if (!session) {
      setSyncStatus('local');
      return;
    }

    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return;
    }

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(async () => {
      try {
        setSyncStatus('syncing');
        const driver = getCloudDriver(session.provider);
        const syncedAt = await driver.pushState(
          session,
          { subscriptions, usdRate, monthlyBudget },
          cloudConfig
        );
        setLastSyncedAt(syncedAt);
        setSyncStatus('synced');
      } catch {
        setSyncStatus('error');
      }
    }, 900);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [session, subscriptions, usdRate, monthlyBudget, cloudConfig]);

  const updateCloudConfig = useCallback((nextConfig) => {
    setCloudConfig(nextConfig);
    saveCloudConfig(nextConfig);
  }, []);

  const signInWithEmail = useCallback(
    async (email, password, isSignUp = false) => {
      setIsAuthLoading(true);
      try {
        const driver = getCloudDriver(cloudConfig.provider);
        const nextSession = isSignUp
          ? await driver.signUpWithEmail(email, password, cloudConfig)
          : await driver.signInWithEmail(email, password, cloudConfig);

        setSession(nextSession);
        saveSession(nextSession);
        const action = await hydrateFromRemote(nextSession, cloudConfig);
        return { session: nextSession, action };
      } finally {
        setIsAuthLoading(false);
      }
    },
    [cloudConfig, hydrateFromRemote]
  );

  const signInWithGoogle = useCallback(async () => {
    setIsAuthLoading(true);
    try {
      const driver = getCloudDriver(cloudConfig.provider);
      const nextSession = await driver.signInWithGoogle(cloudConfig);
      if (nextSession) {
        setSession(nextSession);
        saveSession(nextSession);
        const action = await hydrateFromRemote(nextSession, cloudConfig);
        return { session: nextSession, action };
      }
      return { redirected: true };
    } finally {
      setIsAuthLoading(false);
    }
  }, [cloudConfig, hydrateFromRemote]);

  const signOut = useCallback(() => {
    setSession(null);
    saveSession(null);
    setSyncStatus('local');
    setLastSyncedAt(null);
  }, []);

  const syncNow = useCallback(async () => {
    if (!session) return null;
    setSyncStatus('syncing');
    try {
      const driver = getCloudDriver(session.provider);
      const syncedAt = await driver.pushState(
        session,
        { subscriptions, usdRate, monthlyBudget },
        cloudConfig
      );
      setLastSyncedAt(syncedAt);
      setSyncStatus('synced');
      return syncedAt;
    } catch (err) {
      setSyncStatus('error');
      throw err;
    }
  }, [session, subscriptions, usdRate, monthlyBudget, cloudConfig]);

  return {
    cloudConfig,
    updateCloudConfig,
    session,
    syncStatus,
    lastSyncedAt,
    isAuthLoading,
    signInWithEmail,
    signInWithGoogle,
    signOut,
    syncNow,
  };
}
