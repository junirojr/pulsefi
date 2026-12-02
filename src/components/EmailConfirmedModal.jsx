import React, { useEffect } from 'react';
import { CheckCircle2, AlertTriangle, LogIn, ArrowRight, X } from 'lucide-react';

/**
 * Accessible dialog shown after the user returns from a Supabase email confirmation link.
 * Guides the user directly to login (or straight to the dashboard if already authenticated).
 */
export function EmailConfirmedModal({
  redirectStatus,
  isAuthenticated,
  onGoToLogin,
  onClose,
}) {
  const isOpen =
    Boolean(redirectStatus) && redirectStatus.kind !== 'none';

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isError = redirectStatus.kind === 'error';
  const titleText = resolveTitle(isError);
  const descriptionText = resolveDescription(
    isError,
    isAuthenticated,
    redirectStatus.message
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="email-confirmed-modal-title"
        onClick={(mouseEvent) => mouseEvent.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-md rounded-t-2xl sm:rounded-xl shadow-2xl p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <StatusIcon isError={isError} />
            <div>
              <h2
                id="email-confirmed-modal-title"
                className="text-sm font-semibold text-white tracking-tight"
              >
                {titleText}
              </h2>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                Validação de conta PulseFi
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar aviso"
            className="min-h-[36px] min-w-[36px] rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-xs text-neutral-300 leading-relaxed">
          {descriptionText}
        </p>

        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          {!isAuthenticated && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] sm:min-h-0 px-3.5 py-2 rounded-lg text-xs font-medium text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
            >
              Continuar sem entrar
            </button>
          )}

          {!isAuthenticated && (
            <button
              type="button"
              onClick={onGoToLogin}
              className="min-h-[42px] sm:min-h-0 px-4 py-2 rounded-lg bg-white hover:bg-neutral-200 active:scale-[0.98] text-neutral-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-all shadow-sm"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              Ir para o Login
            </button>
          )}

          {isAuthenticated && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] sm:min-h-0 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-neutral-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-all shadow-sm"
            >
              <span>Ir para o painel</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default EmailConfirmedModal;

function StatusIcon({ isError }) {
  if (isError) {
    return (
      <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
        <AlertTriangle className="w-5 h-5" aria-hidden="true" />
      </div>
    );
  }
  return (
    <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
      <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
    </div>
  );
}

function resolveTitle(isError) {
  if (isError) return 'Link de confirmação inválido ou expirado';
  return 'E-mail validado com sucesso!';
}

function resolveDescription(isError, isAuthenticated, errorMessage) {
  if (isError) {
    return (
      errorMessage ||
      'Esse link já foi usado ou expirou. Clique em "Ir para o Login" para entrar na sua conta.'
    );
  }
  if (isAuthenticated) {
    return 'Sua conta foi confirmada e você já está conectado. Suas assinaturas serão sincronizadas automaticamente na nuvem.';
  }
  return 'Seu endereço de e-mail foi confirmado. Clique em "Ir para o Login" para entrar com seu e-mail e senha.';
}
