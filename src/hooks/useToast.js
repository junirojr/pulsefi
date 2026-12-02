import { useState, useRef, useCallback, useEffect } from 'react';

/**
 * Hook simples para exibir mensagens temporárias de feedback (Toast).
 * Limpa o timeout anterior ao disparar uma nova mensagem.
 */
export function useToast(durationMs = 2800) {
  const [message, setMessage] = useState(null);
  const timerRef = useRef(null);

  const showToast = useCallback(
    (nextMessage) => {
      setMessage(nextMessage);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setMessage(null);
      }, durationMs);
    },
    [durationMs]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return { message, showToast };
}
