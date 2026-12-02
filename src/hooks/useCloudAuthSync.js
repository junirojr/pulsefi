import { useState, useEffect, useCallback, useRef } from 'react';
import {
  consumeOAuthRedirectSession,
  getCloudDriver,
  getInitialCloudConfig,
  loadSavedSession,
  saveCloudConfig,
  saveSession,
} from '../services/cloudSyncService';

const AUTO_SYNC_DEBOUNCE_MS = 900;

/**
 * Hybrid authentication and pluggable cloud sync hook (Local Sandbox, Firebase, Supabase).
 */
export function useCloudAuthSync({
  subscriptions,
  usdRate,
  monthlyBudget,
  onApplyRemoteState,
}) {
  const [cloudConfig, setCloudConfig] = useState(getInitialCloudConfig);
  const [session, setSession] = useState(loadSavedSession);
  const [syncStatus, setSyncStatus] = useState(resolveInitialSyncStatus);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  const skipNextAutoSyncRef = useRef(false);
  const debounceTimerRef = useRef(null);

  const hydrateFromRemote = useCallback(
    async (activeSession, activeConfig) => {
      const driver = getCloudDriver(activeSession.provider);
      setSyncStatus('syncing');
      const remoteSnapshot = await driver.pullState(activeSession, activeConfig);
      const hasRemoteSubscriptions =
        Boolean(remoteSnapshot) &&
        Array.isArray(remoteSnapshot.subscriptions) &&
        remoteSnapshot.subscriptions.length > 0;

      if (hasRemoteSubscriptions) {
        skipNextAutoSyncRef.current = true;
        onApplyRemoteState(remoteSnapshot);
        setLastSyncedAt(remoteSnapshot.updatedAt || new Date().toISOString());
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

  useEffect(() => {
    consumeOAuthRedirectSession(cloudConfig)
      .then((oauthSession) => {
        if (!oauthSession) return undefined;
        setSession(oauthSession);
        saveSession(oauthSession);
        return hydrateFromRemote(oauthSession, cloudConfig);
      })
      .catch(() => {
        setSyncStatus('error');
      });
    // Runs once on mount to consume OAuth redirect hash
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!session) {
      setSyncStatus('local');
      return undefined;
    }

    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return undefined;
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
    }, AUTO_SYNC_DEBOUNCE_MS);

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
        const nextSession = await executeEmailAuth(
          cloudConfig,
          email,
          password,
          isSignUp
        );
        setSession(nextSession);
        saveSession(nextSession);
        const syncAction = await hydrateFromRemote(nextSession, cloudConfig);
        return { session: nextSession, action: syncAction };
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
      if (!nextSession) return { redirected: true };

      setSession(nextSession);
      saveSession(nextSession);
      const syncAction = await hydrateFromRemote(nextSession, cloudConfig);
      return { session: nextSession, action: syncAction };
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
    } catch (syncError) {
      setSyncStatus('error');
      throw syncError;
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

function resolveInitialSyncStatus() {
  if (loadSavedSession()) return 'synced';
  return 'local';
}

function executeEmailAuth(cloudConfig, email, password, isSignUp) {
  const driver = getCloudDriver(cloudConfig.provider);
  if (isSignUp) return driver.signUpWithEmail(email, password, cloudConfig);
  return driver.signInWithEmail(email, password, cloudConfig);
}
