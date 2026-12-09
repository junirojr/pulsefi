import { useState, useEffect } from 'react';
import { CloudOff } from 'lucide-react';
import {
  resolveAuthSubmitLabel,
  resolvePostLoginToast,
  resolveSubTabClass,
} from './cloudModalStyles';

export function CloudAuthForm({
  initialAuthMode = 'login',
  cloudConfig,
  pendingMfaChallenge,
  isAuthLoading,
  onSignInWithEmail,
  onCompleteMfaLogin,
  onCancelMfaLogin,
  onSignInWithGoogle,
  onOpenPrivacyPolicy,
  onShowToast,
  onError,
}) {
  const [authMode, setAuthMode] = useState(initialAuthMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedPrivacyPolicy, setAcceptedPrivacyPolicy] = useState(false);
  const [mfaCodeDraft, setMfaCodeDraft] = useState('');

  useEffect(() => {
    setAuthMode(initialAuthMode);
  }, [initialAuthMode]);

  const handleAuthSubmit = async (formEvent) => {
    formEvent.preventDefault();
    onError(null);

    const requiresConsent = authMode === 'signup' && !acceptedPrivacyPolicy;
    if (requiresConsent) {
      onError('Aceite a Política de Privacidade para criar sua conta.');
      return;
    }

    try {
      const authResult = await onSignInWithEmail(
        email,
        password,
        authMode === 'signup'
      );
      if (authResult?.mfaRequired) {
        onShowToast('Digite o código do seu autenticador (2FA).');
        setPassword('');
        return;
      }
      onShowToast(resolvePostLoginToast(authResult.action));
      setEmail('');
      setPassword('');
      setAcceptedPrivacyPolicy(false);
    } catch (authError) {
      onError(authError.message || 'Falha na autenticação.');
    }
  };

  const handleMfaSubmit = async (formEvent) => {
    formEvent.preventDefault();
    if (!onCompleteMfaLogin) return;
    onError(null);
    try {
      const mfaResult = await onCompleteMfaLogin(mfaCodeDraft);
      setMfaCodeDraft('');
      setEmail('');
      setPassword('');
      onShowToast(resolvePostLoginToast(mfaResult?.action));
    } catch (mfaError) {
      onError(mfaError?.message || 'Código 2FA inválido.');
    }
  };

  const handleGoogleLogin = async () => {
    onError(null);
    try {
      const googleResult = await onSignInWithGoogle();
      if (!googleResult?.redirected) {
        onShowToast('Conectado com Google!');
      }
    } catch (authError) {
      onError(authError.message || 'Erro ao conectar com Google.');
    }
  };

  if (pendingMfaChallenge) {
    return (
      <form onSubmit={handleMfaSubmit} className="space-y-3">
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 space-y-1">
          <p className="text-xs font-semibold text-white">
            Verificação em 2 Fatores (2FA)
          </p>
          <p className="text-[11px] text-neutral-300">
            Digite o código de 6 dígitos do seu aplicativo autenticador para concluir o acesso.
          </p>
        </div>

        <div>
          <label
            htmlFor="cloud-mfa-code"
            className="block text-[11px] font-medium text-neutral-300 mb-1"
          >
            Código do autenticador
          </label>
          <input
            id="cloud-mfa-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            autoFocus
            value={mfaCodeDraft}
            onChange={(changeEvent) => setMfaCodeDraft(changeEvent.target.value)}
            placeholder="000000"
            className="w-full min-h-[40px] bg-neutral-950 border border-white/10 rounded-lg py-2 px-3 text-xs text-white font-mono tracking-widest placeholder-neutral-600 focus:outline-none focus:border-white/40"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isAuthLoading}
            onClick={() => {
              setMfaCodeDraft('');
              onError(null);
              onCancelMfaLogin?.();
            }}
            className="flex-1 min-h-[40px] py-2 rounded-lg bg-neutral-950 border border-white/10 hover:border-white/25 text-xs font-medium text-neutral-300 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isAuthLoading}
            className="flex-1 min-h-[40px] py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs disabled:opacity-50"
          >
            Verificar 2FA
          </button>
        </div>
      </form>
    );
  }

  const submitButtonLabel = resolveAuthSubmitLabel(isAuthLoading, authMode);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setAuthMode('login')}
            className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${resolveSubTabClass(
              authMode === 'login'
            )}`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => setAuthMode('signup')}
            className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${resolveSubTabClass(
              authMode === 'signup'
            )}`}
          >
            Criar Conta
          </button>
        </div>
        <span className="text-[10px] text-neutral-500 flex items-center gap-1">
          <CloudOff className="w-3 h-3" aria-hidden="true" /> Modo Convidado Local
        </span>
      </div>

      <form onSubmit={handleAuthSubmit} className="space-y-2.5">
        <div>
          <label
            htmlFor="cloud-auth-email"
            className="block text-[11px] font-medium text-neutral-300 mb-1"
          >
            E-mail
          </label>
          <input
            id="cloud-auth-email"
            type="email"
            required
            autoComplete="email"
            placeholder="seu@email.com"
            value={email}
            onChange={(changeEvent) => setEmail(changeEvent.target.value)}
            className="w-full min-h-[40px] bg-neutral-950 border border-white/10 rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
          />
        </div>

        {cloudConfig.provider !== 'local' && (
          <div>
            <label
              htmlFor="cloud-auth-password"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Senha
            </label>
            <input
              id="cloud-auth-password"
              type="password"
              required
              minLength={6}
              autoComplete="current-password"
              placeholder="Mínimo 6 caracteres"
              value={password}
              onChange={(changeEvent) => setPassword(changeEvent.target.value)}
              className="w-full min-h-[40px] bg-neutral-950 border border-white/10 rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
            />
          </div>
        )}

        {authMode === 'signup' && (
          <div className="flex items-start gap-2 pt-1">
            <input
              id="cloud-lgpd-consent"
              type="checkbox"
              required
              checked={acceptedPrivacyPolicy}
              onChange={(changeEvent) =>
                setAcceptedPrivacyPolicy(changeEvent.target.checked)
              }
              className="mt-0.5 w-4 h-4 rounded border-white/20 bg-neutral-950 text-emerald-500 focus:ring-emerald-500"
            />
            <label
              htmlFor="cloud-lgpd-consent"
              className="text-[11px] text-neutral-400 leading-snug"
            >
              Li e concordo com a{' '}
              <button
                type="button"
                onClick={onOpenPrivacyPolicy}
                className="text-emerald-400 hover:text-emerald-300 underline font-medium"
              >
                Política de Privacidade (LGPD)
              </button>
              .
            </label>
          </div>
        )}

        <button
          type="submit"
          disabled={isAuthLoading}
          className="w-full min-h-[40px] py-2 rounded-lg bg-white hover:bg-neutral-200 text-neutral-950 font-medium text-xs transition-all disabled:opacity-50"
        >
          {submitButtonLabel}
        </button>
      </form>

      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={isAuthLoading}
        className="w-full min-h-[40px] py-2 rounded-lg bg-neutral-950 border border-white/10 hover:border-white/25 text-xs font-medium text-neutral-200 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
      >
        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.5 14.5 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
          />
        </svg>
        Continuar com Google
      </button>
    </div>
  );
}
