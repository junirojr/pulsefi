import { useState, useEffect, useCallback } from 'react';
import {
  getSyncStatusSnapshot,
  retryPendingSyncOperations,
  subscribeSyncStatus,
} from '../services/syncStatusStore';

/**
 * React hook subscribing to global cloud sync status and failed-write retry queue.
 */
export function useSyncStatus() {
  const [snapshot, setSnapshot] = useState(getSyncStatusSnapshot);

  useEffect(() => {
    return subscribeSyncStatus(setSnapshot);
  }, []);

  const retryAll = useCallback(() => {
    return retryPendingSyncOperations();
  }, []);

  return {
    ...snapshot,
    retryAll,
  };
}
