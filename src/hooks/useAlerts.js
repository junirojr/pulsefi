import { useState, useEffect, useMemo, useCallback } from 'react';
import { DEFAULT_ALERT_PREFS, STORAGE_KEYS } from '../domain/constants';
import {
  buildDueAlertsSummary,
  shouldTriggerDailyNotification,
} from '../domain/alerts';
import { toIsoDate } from '../domain/subscriptions';
import {
  dispatchBrowserNotification,
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  sendEmailDigest,
} from '../services/notificationService';
import { readStorageJSON, writeStorageJSON } from '../services/storageService';

/**
 * Hook para notificações locais no navegador (Web Notifications API)
 * e disparo plugável de resumo por e-mail.
 */
export function useAlerts(subscriptions, usdRate) {
  const [alertPrefs, setAlertPrefs] = useState(() => ({
    ...DEFAULT_ALERT_PREFS,
    ...readStorageJSON(STORAGE_KEYS.ALERT_PREFS, {}),
  }));
  const [permission, setPermission] = useState(getBrowserNotificationPermission);
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  useEffect(() => {
    writeStorageJSON(STORAGE_KEYS.ALERT_PREFS, alertPrefs);
  }, [alertPrefs]);

  const alertSummary = useMemo(
    () => buildDueAlertsSummary(subscriptions, usdRate, alertPrefs.daysBefore),
    [subscriptions, usdRate, alertPrefs.daysBefore]
  );

  // Dispara no máximo 1 notificação automática por dia quando habilitado
  useEffect(() => {
    if (!alertPrefs.browserEnabled || permission !== 'granted') return;
    if (alertSummary.count === 0) return;

    const lastNotified = localStorage.getItem(STORAGE_KEYS.LAST_NOTIFIED);
    if (!shouldTriggerDailyNotification(lastNotified)) return;

    dispatchBrowserNotification(alertSummary.title, alertSummary.body).then(
      (sent) => {
        if (sent) {
          localStorage.setItem(STORAGE_KEYS.LAST_NOTIFIED, toIsoDate(new Date()));
        }
      }
    );
  }, [alertPrefs.browserEnabled, permission, alertSummary]);

  const updateAlertPrefs = useCallback((patch) => {
    setAlertPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleBrowserAlerts = useCallback(async () => {
    if (alertPrefs.browserEnabled) {
      updateAlertPrefs({ browserEnabled: false });
      return { enabled: false, permission };
    }

    const nextPerm = await requestBrowserNotificationPermission();
    setPermission(nextPerm);

    if (nextPerm === 'granted') {
      updateAlertPrefs({ browserEnabled: true });
      return { enabled: true, permission: nextPerm };
    }

    return { enabled: false, permission: nextPerm };
  }, [alertPrefs.browserEnabled, permission, updateAlertPrefs]);

  const testBrowserAlert = useCallback(async () => {
    let currentPerm = getBrowserNotificationPermission();
    if (currentPerm === 'default') {
      currentPerm = await requestBrowserNotificationPermission();
      setPermission(currentPerm);
    }
    if (currentPerm !== 'granted') {
      return false;
    }
    return dispatchBrowserNotification(alertSummary.title, alertSummary.body);
  }, [alertSummary]);

  const sendEmailAlertNow = useCallback(async () => {
    setIsSendingEmail(true);
    try {
      await sendEmailDigest(alertPrefs, alertSummary);
      return alertSummary;
    } finally {
      setIsSendingEmail(false);
    }
  }, [alertPrefs, alertSummary]);

  return {
    alertPrefs,
    updateAlertPrefs,
    permission,
    alertSummary,
    isSendingEmail,
    toggleBrowserAlerts,
    testBrowserAlert,
    sendEmailAlertNow,
  };
}
