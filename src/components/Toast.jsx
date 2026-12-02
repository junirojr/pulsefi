import React from 'react';
import { Check } from 'lucide-react';

/**
 * Notificação flutuante discreta de feedback de ações.
 */
export function Toast({ message }) {
  return (
    <div
      className={`fixed bottom-20 lg:bottom-5 right-5 z-50 pointer-events-none transition-all duration-300 transform ${
        message ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="bg-neutral-900 border border-white/10 text-neutral-200 text-xs px-3.5 py-2.5 rounded-lg shadow-xl flex items-center gap-2.5">
        <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
        <span>{message}</span>
      </div>
    </div>
  );
}
