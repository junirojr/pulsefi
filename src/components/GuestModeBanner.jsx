import React from 'react';
import { AlertTriangle, UserCircle2 } from 'lucide-react';

/**
 * Persistent notice displayed while the user is browsing without an account,
 * warning that local-only data is not preserved across devices or cache clears.
 */
export function GuestModeBanner({ onOpenAccountModal }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-5 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start sm:items-center gap-2.5 min-w-0">
        <AlertTriangle
          className="w-4 h-4 text-amber-400 shrink-0 mt-0.5 sm:mt-0"
          aria-hidden="true"
        />
        <p className="text-xs text-amber-100/90 leading-relaxed">
          <strong className="font-semibold text-amber-300">
            Seus dados não serão mantidos sem uma conta:
          </strong>{' '}
          eles ficam salvos apenas neste navegador e serão perdidos se você limpar o
          cache ou trocar de dispositivo.
        </p>
      </div>

      <button
        type="button"
        onClick={onOpenAccountModal}
        className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-neutral-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 transition-all"
      >
        <UserCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        Criar conta / Entrar
      </button>
    </div>
  );
}
