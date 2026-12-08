/**
 * Lightweight pub/sub store for cloud sync telemetry and failed write retry queue.
 * Captures network/Supabase errors instead of silently dropping them.
 */

const listeners = new Set();
const pendingRetries = new Map();

let inFlightCount = 0;
let lastSyncedAt = null;
let lastErrorMessage = '';
let retryCounter = 0;

export function getSyncStatusSnapshot() {
  return {
    inFlightCount,
    pendingCount: pendingRetries.size,
    lastSyncedAt,
    lastErrorMessage,
    state: resolveSyncState(inFlightCount, pendingRetries.size),
  };
}

export function subscribeSyncStatus(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Tracks an async cloud write operation. On rejection, registers it in the
 * retry queue so the user can retry failed writes with one click.
 */
export function trackSyncOperation(label, operationFn, dedupKey = null) {
  inFlightCount += 1;
  emitChange();

  const retryId = dedupKey || `retry_${++retryCounter}`;

  return Promise.resolve()
    .then(() => operationFn())
    .then((result) => {
      pendingRetries.delete(retryId);
      lastSyncedAt = new Date().toISOString();
      if (pendingRetries.size === 0) {
        lastErrorMessage = '';
      }
      return result;
    })
    .catch((error) => {
      const message =
        error?.message || `Falha ao sincronizar (${label || 'nuvem'})`;
      lastErrorMessage = message;
      pendingRetries.set(retryId, {
        id: retryId,
        label: label || 'sincronização',
        operationFn,
        failedAt: new Date().toISOString(),
      });
      return null;
    })
    .finally(() => {
      inFlightCount = Math.max(0, inFlightCount - 1);
      emitChange();
    });
}

/**
 * Retries every queued failed operation sequentially to preserve parent/child order.
 */
export async function retryPendingSyncOperations() {
  const entries = Array.from(pendingRetries.values());
  if (entries.length === 0) return { retried: 0, remaining: 0 };

  let succeededCount = 0;
  for (const entry of entries) {
    inFlightCount += 1;
    emitChange();
    try {
      await entry.operationFn();
      pendingRetries.delete(entry.id);
      lastSyncedAt = new Date().toISOString();
      succeededCount += 1;
    } catch (error) {
      lastErrorMessage = error?.message || `Falha ao reenviar (${entry.label})`;
    } finally {
      inFlightCount = Math.max(0, inFlightCount - 1);
      emitChange();
    }
  }

  if (pendingRetries.size === 0) {
    lastErrorMessage = '';
    emitChange();
  }

  return { retried: succeededCount, remaining: pendingRetries.size };
}

export function resetSyncStatusStore() {
  pendingRetries.clear();
  inFlightCount = 0;
  lastSyncedAt = null;
  lastErrorMessage = '';
  emitChange();
}

function resolveSyncState(activeCount, failedCount) {
  if (activeCount > 0) return 'syncing';
  if (failedCount > 0) return 'error';
  return 'idle';
}

function emitChange() {
  const snapshot = getSyncStatusSnapshot();
  for (const listener of listeners) {
    listener(snapshot);
  }
}
