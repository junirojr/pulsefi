import { useState, useRef, useCallback, useEffect } from 'react';

const DEFAULT_TOAST_DURATION_MS = 4000;

/**
 * Manages transient toast notifications with optional Undo/action callback.
 */
export function useToast(defaultDurationMs = DEFAULT_TOAST_DURATION_MS) {
  const [toast, setToast] = useState(null);
  const dismissTimerRef = useRef(null);

  const dismissToast = useCallback(() => {
    if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    setToast(null);
  }, []);

  const showToast = useCallback(
    (message, options = {}) => {
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);

      const durationMs = options.durationMs || defaultDurationMs;
      setToast({
        message,
        actionLabel: options.actionLabel || null,
        onAction: options.onAction || null,
      });

      dismissTimerRef.current = setTimeout(() => {
        setToast(null);
      }, durationMs);
    },
    [defaultDurationMs]
  );

  useEffect(() => {
    return () => {
      if (dismissTimerRef.current) clearTimeout(dismissTimerRef.current);
    };
  }, []);

  return { toast, showToast, dismissToast };
}
