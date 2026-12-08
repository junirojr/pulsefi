import { useState, useEffect, useCallback, useRef } from 'react';
import {
  clearAccountLocalStorage,
  consumeOAuthRedirectSession,
  getCloudDriver,
  getInitialCloudConfig,
  loadSavedSession,
  saveCloudConfig,
  saveSession,
  updateUserDisplayName,
} from '../services/cloudSyncService';

const AUTO_SYNC_DEBOUNCE_MS = 900;

/**
 * Hybrid authentication and pluggable cloud sync hook with strict session isolation.
 * Clears previous account data on sign-out and guards in-flight requests against account switches.
 */
export function useCloudAuthSync({
  subscriptions,
  usdRate,
  monthlyBudget,
  onApplyRemoteState,
  onClearLocalSessionState,
}) {
  const [cloudConfig, setCloudConfig] = useState(getInitialCloudConfig);
  const [session, setSession] = useState(loadSavedSession);
  const [syncStatus, setSyncStatus] = useState(resolveInitialSyncStatus);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  const activeUidRef = useRef(session?.uid || null);
  const skipNextAutoSyncRef = useRef(false);
  const debounceTimerRef = useRef(null);

  useEffect(() => {
    activeUidRef.current = session?.uid || null;
  }, [session]);

  const hydrateFromRemote = useCallback(
    async (activeSession, activeConfig) => {
      activeUidRef.current = activeSession.uid;
      const driver = getCloudDriver(activeSession.provider);
      setSyncStatus('syncing');

      const remoteSnapshot = await driver.pullState(activeSession, activeConfig);
      if (activeUidRef.current !== activeSession.uid) return 'aborted';

      const hasRemoteDocument =
        Boolean(remoteSnapshot) && Array.isArray(remoteSnapshot.subscriptions);

      if (hasRemoteDocument) {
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
      if (activeUidRef.current !== activeSession.uid) return 'aborted';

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
    const scheduledUid = session.uid;

    debounceTimerRef.current = setTimeout(async () => {
      if (activeUidRef.current !== scheduledUid) return;
      try {
        setSyncStatus('syncing');
        const driver = getCloudDriver(session.provider);
        const syncedAt = await driver.pushState(
          session,
          { subscriptions, usdRate, monthlyBudget },
          cloudConfig
        );
        if (activeUidRef.current !== scheduledUid) return;
        setLastSyncedAt(syncedAt);
        setSyncStatus('synced');
      } catch {
        if (activeUidRef.current === scheduledUid) {
          setSyncStatus('error');
        }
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
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    activeUidRef.current = null;
    skipNextAutoSyncRef.current = true;
    setSession(null);
    saveSession(null);
    clearAccountLocalStorage();
    if (onClearLocalSessionState) onClearLocalSessionState();
    setSyncStatus('local');
    setLastSyncedAt(null);
  }, [onClearLocalSessionState]);

  const syncNow = useCallback(async () => {
    if (!session) return null;
    const requestedUid = session.uid;
    setSyncStatus('syncing');
    try {
      const driver = getCloudDriver(session.provider);
      const syncedAt = await driver.pushState(
        session,
        { subscriptions, usdRate, monthlyBudget },
        cloudConfig
      );
      if (activeUidRef.current !== requestedUid) return null;
      setLastSyncedAt(syncedAt);
      setSyncStatus('synced');
      return syncedAt;
    } catch (syncError) {
      if (activeUidRef.current === requestedUid) {
        setSyncStatus('error');
      }
      throw syncError;
    }
  }, [session, subscriptions, usdRate, monthlyBudget, cloudConfig]);

  const updateDisplayName = useCallback(
    async (nextDisplayName) => {
      if (!session) return null;
      const updatedSession = await updateUserDisplayName(
        session,
        nextDisplayName,
        cloudConfig
      );
      setSession(updatedSession);
      saveSession(updatedSession);
      return updatedSession;
    },
    [session, cloudConfig]
  );

  const deleteAccountAndData = useCallback(async () => {
    if (!session) return { deletedAuthAccount: false };
    setIsAuthLoading(true);
    try {
      const driver = getCloudDriver(session.provider);
      const deletionResult = await driver.deleteAccountData(session, cloudConfig);
      signOut();
      return deletionResult;
    } finally {
      setIsAuthLoading(false);
    }
  }, [session, cloudConfig, signOut]);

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
    updateDisplayName,
    deleteAccountAndData,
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
