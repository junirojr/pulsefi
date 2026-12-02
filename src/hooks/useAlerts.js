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
 * Manages daily browser due-bill notifications and email digest triggers.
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

  useEffect(() => {
    const canDispatchDaily =
      alertPrefs.browserEnabled &&
      permission === 'granted' &&
      alertSummary.count > 0;
    if (!canDispatchDaily) return;

    const lastNotifiedDate = localStorage.getItem(STORAGE_KEYS.LAST_NOTIFIED);
    if (!shouldTriggerDailyNotification(lastNotifiedDate)) return;

    dispatchBrowserNotification(alertSummary.title, alertSummary.body).then(
      (wasDispatched) => {
        if (wasDispatched) {
          localStorage.setItem(STORAGE_KEYS.LAST_NOTIFIED, toIsoDate(new Date()));
        }
      }
    );
  }, [alertPrefs.browserEnabled, permission, alertSummary]);

  const updateAlertPrefs = useCallback((prefsPatch) => {
    setAlertPrefs((previousPrefs) => ({ ...previousPrefs, ...prefsPatch }));
  }, []);

  const toggleBrowserAlerts = useCallback(async () => {
    if (alertPrefs.browserEnabled) {
      updateAlertPrefs({ browserEnabled: false });
      return { enabled: false, permission };
    }

    const grantedPermission = await requestBrowserNotificationPermission();
    setPermission(grantedPermission);

    if (grantedPermission === 'granted') {
      updateAlertPrefs({ browserEnabled: true });
      return { enabled: true, permission: grantedPermission };
    }

    return { enabled: false, permission: grantedPermission };
  }, [alertPrefs.browserEnabled, permission, updateAlertPrefs]);

  const testBrowserAlert = useCallback(async () => {
    let currentPermission = getBrowserNotificationPermission();
    if (currentPermission === 'default') {
      currentPermission = await requestBrowserNotificationPermission();
      setPermission(currentPermission);
    }
    if (currentPermission !== 'granted') return false;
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

  const resetAlertPrefs = useCallback(() => {
    setAlertPrefs({ ...DEFAULT_ALERT_PREFS });
  }, []);

  return {
    alertPrefs,
    updateAlertPrefs,
    resetAlertPrefs,
    permission,
    alertSummary,
    isSendingEmail,
    toggleBrowserAlerts,
    testBrowserAlert,
    sendEmailAlertNow,
  };
}
