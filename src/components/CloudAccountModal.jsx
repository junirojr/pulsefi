import React, { useState, useEffect } from 'react';
import {
  X,
  Cloud,
  CloudOff,
  Bell,
  Mail,
  LogOut,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  Send,
  Trash2,
  Pencil,
  Check,
} from 'lucide-react';
import { CLOUD_PROVIDERS } from '../domain/constants';
import { isManagedCloudBuild } from '../services/cloudSyncService';
import { MfaSecuritySection } from './MfaSecuritySection';

/**
 * Accessible dialog for Hybrid Cloud Sync (Local Sandbox, Firebase, Supabase)
 * and Browser / Email Due-Bill Alerts.
 */
export function CloudAccountModal({
  isOpen,
  initialTab = 'cloud',
  initialAuthMode = 'login',
  onClose,
  cloudAuth,
  alerts,
  onShowToast,
  onOpenPrivacyPolicy,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    if (!isOpen) return undefined;
    setActiveTab(initialTab);

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, initialTab, onClose]);

  if (!isOpen) return null;

  const cloudTabClass = resolveModalTabClass(activeTab === 'cloud');
  const alertsTabClass = resolveModalTabClass(activeTab === 'alerts');

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cloud-modal-title"
        onClick={(mouseEvent) => mouseEvent.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-md rounded-t-2xl sm:rounded-xl shadow-2xl p-5 overflow-hidden max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h2
              id="cloud-modal-title"
              className="text-sm font-semibold text-white tracking-tight flex items-center gap-2"
            >
              <Cloud className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              Nuvem &amp; Alertas
            </h2>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Sincronize entre dispositivos e configure avisos automáticos
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="min-h-[36px] min-w-[36px] rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div
          role="tablist"
          aria-label="Seções de nuvem e alertas"
          className="grid grid-cols-2 gap-1.5 bg-neutral-950 p-1 rounded-lg border border-white/[0.06] my-4"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cloud'}
            onClick={() => setActiveTab('cloud')}
            className={`min-h-[38px] py-1.5 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${cloudTabClass}`}
          >
            <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
            Conta &amp; Sync
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'alerts'}
            onClick={() => setActiveTab('alerts')}
            className={`min-h-[38px] py-1.5 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${alertsTabClass}`}
          >
            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
            Alertas &amp; E-mail
          </button>
        </div>

        {activeTab === 'cloud' && (
          <CloudTab
            initialAuthMode={initialAuthMode}
            cloudConfig={cloudAuth.cloudConfig}
            onUpdateCloudConfig={cloudAuth.updateCloudConfig}
            session={cloudAuth.session}
            pendingMfaChallenge={cloudAuth.pendingMfaChallenge}
            syncStatus={cloudAuth.syncStatus}
            lastSyncedAt={cloudAuth.lastSyncedAt}
            isAuthLoading={cloudAuth.isAuthLoading}
            onSignInWithEmail={cloudAuth.signInWithEmail}
            onCompleteMfaLogin={cloudAuth.completeMfaLogin}
            onCancelMfaLogin={cloudAuth.cancelMfaLogin}
            onUpgradeSession={cloudAuth.upgradeSessionTokens}
            onSignInWithGoogle={cloudAuth.signInWithGoogle}
            onSignOut={cloudAuth.signOut}
            onSyncNow={cloudAuth.syncNow}
            onUpdateDisplayName={cloudAuth.updateDisplayName}
            onDeleteAccountAndData={cloudAuth.deleteAccountAndData}
            onOpenPrivacyPolicy={onOpenPrivacyPolicy}
            onShowToast={onShowToast}
          />
        )}

        {activeTab === 'alerts' && (
          <AlertsTab
            alertPrefs={alerts.alertPrefs}
            onUpdateAlertPrefs={alerts.updateAlertPrefs}
            permission={alerts.permission}
            alertSummary={alerts.alertSummary}
            isSendingEmail={alerts.isSendingEmail}
            onToggleBrowserAlerts={alerts.toggleBrowserAlerts}
            onTestBrowserAlert={alerts.testBrowserAlert}
            onSendEmailAlertNow={alerts.sendEmailAlertNow}
            onShowToast={onShowToast}
          />
        )}
      </div>
    </div>
  );
}

export default CloudAccountModal;

function CloudTab({
  initialAuthMode = 'login',
  cloudConfig,
  onUpdateCloudConfig,
  session,
  pendingMfaChallenge,
  syncStatus,
  lastSyncedAt,
  isAuthLoading,
  onSignInWithEmail,
  onCompleteMfaLogin,
  onCancelMfaLogin,
  onUpgradeSession,
  onSignInWithGoogle,
  onSignOut,
  onSyncNow,
  onUpdateDisplayName,
  onDeleteAccountAndData,
  onOpenPrivacyPolicy,
  onShowToast,
}) {
  const [authMode, setAuthMode] = useState(initialAuthMode);

  useEffect(() => {
    setAuthMode(initialAuthMode);
  }, [initialAuthMode]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptedPrivacyPolicy, setAcceptedPrivacyPolicy] = useState(false);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [showProviderKeys, setShowProviderKeys] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isEditingName, setIsEditingName] = useState(false);
  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [isSavingName, setIsSavingName] = useState(false);
  const [mfaCodeDraft, setMfaCodeDraft] = useState('');

  const handleStartEditName = () => {
    setErrorMessage(null);
    setDisplayNameDraft(session?.displayName || '');
    setIsEditingName(true);
  };

  const handleSaveDisplayName = async (formEvent) => {
    formEvent.preventDefault();
    if (!onUpdateDisplayName) return;
    setErrorMessage(null);
    setIsSavingName(true);
    try {
      await onUpdateDisplayName(displayNameDraft);
      setIsEditingName(false);
      onShowToast('Nome de exibição atualizado!');
    } catch (nameError) {
      setErrorMessage(nameError?.message || 'Erro ao atualizar nome.');
    } finally {
      setIsSavingName(false);
    }
  };

  const handleAuthSubmit = async (formEvent) => {
    formEvent.preventDefault();
    setErrorMessage(null);

    const requiresConsent = authMode === 'signup' && !acceptedPrivacyPolicy;
    if (requiresConsent) {
      setErrorMessage('Aceite a Política de Privacidade para criar sua conta.');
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
      setErrorMessage(authError.message || 'Falha na autenticação.');
    }
  };

  const handleMfaSubmit = async (formEvent) => {
    formEvent.preventDefault();
    if (!onCompleteMfaLogin) return;
    setErrorMessage(null);
    try {
      const mfaResult = await onCompleteMfaLogin(mfaCodeDraft);
      setMfaCodeDraft('');
      setEmail('');
      setPassword('');
      onShowToast(resolvePostLoginToast(mfaResult?.action));
    } catch (mfaError) {
      setErrorMessage(mfaError?.message || 'Código 2FA inválido.');
    }
  };

  const handleConfirmDeleteAccount = async () => {
    setErrorMessage(null);
    try {
      const deletionResult = await onDeleteAccountAndData();
      setIsConfirmingDelete(false);
      onShowToast(resolveAccountDeletionToast(deletionResult.deletedAuthAccount));
    } catch (deleteError) {
      setErrorMessage(deleteError.message || 'Erro ao excluir dados da conta.');
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMessage(null);
    try {
      const googleResult = await onSignInWithGoogle();
      if (!googleResult?.redirected) {
        onShowToast('Conectado com Google!');
      }
    } catch (authError) {
      setErrorMessage(authError.message || 'Erro ao conectar com Google.');
    }
  };

  const handleManualSync = async () => {
    setErrorMessage(null);
    try {
      await onSyncNow();
      onShowToast('Sincronização concluída!');
    } catch (syncError) {
      setErrorMessage(syncError.message || 'Erro ao sincronizar.');
    }
  };

  const selectedProvider =
    CLOUD_PROVIDERS.find((provider) => provider.id === cloudConfig.provider) ||
    CLOUD_PROVIDERS[0];
  const showDeveloperConfigPanel = !isManagedCloudBuild();
  const toggleKeysLabel = resolveToggleKeysLabel(showProviderKeys);
  const syncStatusText = resolveSyncStatusText(syncStatus);
  const submitButtonLabel = resolveAuthSubmitLabel(isAuthLoading, authMode);
  const syncSpinnerClass = resolveSpinnerClass(syncStatus === 'syncing');

  return (
    <div className="space-y-4">
      {showDeveloperConfigPanel && (
        <div className="bg-neutral-950/80 border border-white/[0.07] rounded-xl p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-neutral-300">
            Provedor de Nuvem (Plugável)
          </span>
          {cloudConfig.provider !== 'local' && (
            <button
              type="button"
              onClick={() => setShowProviderKeys((previous) => !previous)}
              className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
            >
              <KeyRound className="w-3 h-3" aria-hidden="true" />
              {toggleKeysLabel}
            </button>
          )}
        </div>

        <div
          role="group"
          aria-label="Escolher provedor de nuvem"
          className="grid grid-cols-3 gap-1.5"
        >
          {CLOUD_PROVIDERS.map((providerOption) => {
            const isSelected = cloudConfig.provider === providerOption.id;
            const buttonClass = resolveProviderButtonClass(isSelected);

            return (
              <button
                key={providerOption.id}
                type="button"
                disabled={Boolean(session)}
                aria-pressed={isSelected}
                onClick={() => {
                  onUpdateCloudConfig({ ...cloudConfig, provider: providerOption.id });
                  setShowProviderKeys(providerOption.id !== 'local');
                  setErrorMessage(null);
                }}
                className={`min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] font-medium border transition-all disabled:opacity-60 ${buttonClass}`}
              >
                {providerOption.shortLabel}
              </button>
            );
          })}
        </div>

        <p className="text-[10px] text-neutral-500">
          {selectedProvider.description}
          {session && ' (Saia da conta atual para trocar de provedor.)'}
        </p>

        {showProviderKeys && cloudConfig.provider === 'firebase' && (
          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            <div>
              <label
                htmlFor="cloud-firebase-apikey"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                Firebase API Key
              </label>
              <input
                id="cloud-firebase-apikey"
                type="text"
                placeholder="AIzaSy..."
                value={cloudConfig.firebaseApiKey}
                onChange={(changeEvent) =>
                  onUpdateCloudConfig({
                    ...cloudConfig,
                    firebaseApiKey: changeEvent.target.value.trim(),
                  })
                }
                className="w-full bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
              />
            </div>
            <div>
              <label
                htmlFor="cloud-firebase-projectid"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                Firebase Project ID
              </label>
              <input
                id="cloud-firebase-projectid"
                type="text"
                placeholder="meu-projeto-firebase"
                value={cloudConfig.firebaseProjectId}
                onChange={(changeEvent) =>
                  onUpdateCloudConfig({
                    ...cloudConfig,
                    firebaseProjectId: changeEvent.target.value.trim(),
                  })
                }
                className="w-full bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
              />
            </div>
          </div>
        )}

        {showProviderKeys && cloudConfig.provider === 'supabase' && (
          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            <div>
              <label
                htmlFor="cloud-supabase-url"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                Supabase Project URL
              </label>
              <input
                id="cloud-supabase-url"
                type="url"
                placeholder="https://seu-projeto.supabase.co"
                value={cloudConfig.supabaseUrl}
                onChange={(changeEvent) =>
                  onUpdateCloudConfig({
                    ...cloudConfig,
                    supabaseUrl: changeEvent.target.value.trim(),
                  })
                }
                className="w-full bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
              />
            </div>
            <div>
              <label
                htmlFor="cloud-supabase-anonkey"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                Supabase Anon Key
              </label>
              <input
                id="cloud-supabase-anonkey"
                type="text"
                placeholder="eyJhbGciOi..."
                value={cloudConfig.supabaseAnonKey}
                onChange={(changeEvent) =>
                  onUpdateCloudConfig({
                    ...cloudConfig,
                    supabaseAnonKey: changeEvent.target.value.trim(),
                  })
                }
                className="w-full bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
              />
            </div>
          </div>
        )}
      </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 text-[11px] flex items-start gap-2"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {session && (
        <div className="bg-neutral-950/70 border border-emerald-500/25 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              {!isEditingName && (
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span className="text-xs font-semibold text-white truncate">
                    {session.displayName}
                  </span>
                  <button
                    type="button"
                    onClick={handleStartEditName}
                    aria-label="Editar nome de exibição"
                    title="Editar nome de exibição"
                    className="p-1 rounded text-neutral-400 hover:text-white hover:bg-white/[0.06] shrink-0 transition-colors"
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 shrink-0">
                    {session.provider}
                  </span>
                </div>
              )}

              {isEditingName && (
                <form
                  onSubmit={handleSaveDisplayName}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    autoFocus
                    value={displayNameDraft}
                    onChange={(event) => setDisplayNameDraft(event.target.value)}
                    placeholder="Seu nome"
                    aria-label="Novo nome de exibição"
                    className="w-full bg-neutral-900 border border-emerald-500/40 rounded-md px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                  <button
                    type="submit"
                    disabled={isSavingName}
                    aria-label="Salvar nome"
                    className="p-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-neutral-950 disabled:opacity-50 shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingName(false)}
                    aria-label="Cancelar edição do nome"
                    className="p-1.5 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-300 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </form>
              )}

              <p className="text-[11px] text-neutral-400 truncate mt-0.5 pl-6">
                {session.email}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onSignOut();
                onShowToast('Sessão encerrada. Modo local ativo.');
              }}
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-white/10 text-neutral-300 hover:text-rose-400 text-[11px] flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              Sair
            </button>
          </div>

          <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[11px]">
            <span className="text-neutral-400">
              Status: <strong className="text-emerald-400">{syncStatusText}</strong>
              {lastSyncedAt &&
                ` • ${new Date(lastSyncedAt).toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`}
            </span>
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncStatus === 'syncing'}
              className="min-h-[34px] inline-flex items-center gap-1 text-white hover:text-emerald-300 font-medium disabled:opacity-50"
            >
              <RefreshCw className={`w-3 h-3 ${syncSpinnerClass}`} aria-hidden="true" />
              Sincronizar
            </button>
          </div>

          <MfaSecuritySection
            session={session}
            cloudConfig={cloudConfig}
            onShowToast={onShowToast}
            onUpgradeSession={onUpgradeSession}
          />

          {/* LGPD Art. 18, VI — Right to erasure */}
          <div className="pt-2.5 border-t border-white/[0.06]">
            {!isConfirmingDelete && (
              <button
                type="button"
                onClick={() => setIsConfirmingDelete(true)}
                className="text-[11px] text-rose-400/90 hover:text-rose-300 flex items-center gap-1.5 font-medium transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Excluir dados da nuvem e encerrar conta (LGPD)
              </button>
            )}

            {isConfirmingDelete && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 space-y-2">
                <p className="text-[11px] text-rose-200 leading-relaxed">
                  Isso apaga definitivamente suas assinaturas da nuvem e limpa este
                  dispositivo. Deseja continuar?
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsConfirmingDelete(false)}
                    className="min-h-[32px] px-2.5 py-1 rounded-md text-[11px] text-neutral-300 hover:text-white"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isAuthLoading}
                    onClick={handleConfirmDeleteAccount}
                    className="min-h-[32px] px-3 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold disabled:opacity-50"
                  >
                    Confirmar exclusão
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {!session && pendingMfaChallenge && (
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
                setErrorMessage(null);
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
      )}

      {!session && !pendingMfaChallenge && (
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
      )}
    </div>
  );
}

function AlertsTab({
  alertPrefs,
  onUpdateAlertPrefs,
  permission,
  alertSummary,
  isSendingEmail,
  onToggleBrowserAlerts,
  onTestBrowserAlert,
  onSendEmailAlertNow,
  onShowToast,
}) {
  const [emailError, setEmailError] = useState(null);

  const handleToggleBrowser = async () => {
    const toggleOutcome = await onToggleBrowserAlerts();
    if (toggleOutcome.permission === 'unsupported') {
      onShowToast('Este navegador não suporta notificações nativas.');
      return;
    }
    if (toggleOutcome.permission === 'denied') {
      onShowToast('Permissão bloqueada nas configurações do navegador.');
      return;
    }
    onShowToast(resolveBrowserToggleToast(toggleOutcome.enabled));
  };

  const handleTestBrowser = async () => {
    const wasDispatched = await onTestBrowserAlert();
    onShowToast(resolveBrowserTestToast(wasDispatched));
  };

  const handleSendEmail = async () => {
    setEmailError(null);
    try {
      const sentSummary = await onSendEmailAlertNow();
      onShowToast(`Resumo enviado (${sentSummary.count} cobranças)!`);
    } catch (sendError) {
      setEmailError(sendError.message || 'Falha ao enviar e-mail.');
    }
  };

  const isBrowserActive =
    alertPrefs.browserEnabled && permission === 'granted';
  const browserButtonClass = resolveBrowserToggleButtonClass(isBrowserActive);
  const browserButtonLabel = resolveBrowserToggleButtonLabel(isBrowserActive);
  const sendEmailButtonLabel = resolveSendEmailButtonLabel(isSendingEmail);

  return (
    <div className="space-y-4">
      <div className="bg-neutral-950/80 border border-white/[0.07] rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              Notificações no Navegador
            </h3>
            <p className="text-[10px] text-neutral-500 mt-0.5">
              Alerta diário ao abrir o PulseFi com faturas próximas.
            </p>
          </div>
          <button
            type="button"
            aria-pressed={isBrowserActive}
            onClick={handleToggleBrowser}
            className={`min-h-[36px] px-3 py-1 rounded-md text-[11px] font-medium transition-colors ${browserButtonClass}`}
          >
            {browserButtonLabel}
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-[11px]">
          <div className="flex items-center gap-2">
            <label htmlFor="alert-days-before" className="text-neutral-400">
              Antecedência:
            </label>
            <select
              id="alert-days-before"
              value={alertPrefs.daysBefore}
              onChange={(changeEvent) =>
                onUpdateAlertPrefs({ daysBefore: Number(changeEvent.target.value) })
              }
              className="min-h-[34px] bg-neutral-900 border border-white/10 rounded-md px-2 py-0.5 text-white text-[11px]"
            >
              <option value={3}>3 dias</option>
              <option value={5}>5 dias</option>
              <option value={7}>7 dias</option>
            </select>
          </div>
          <button
            type="button"
            onClick={handleTestBrowser}
            className="min-h-[34px] px-1 text-emerald-400 hover:text-emerald-300 font-medium"
          >
            Testar agora
          </button>
        </div>

        <p className="text-[10px] text-neutral-500">
          Resumo atual: <span className="text-neutral-300">{alertSummary.title}</span>
        </p>
      </div>

      <div className="bg-neutral-950/80 border border-white/[0.07] rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
              Alertas por E-mail (Plugável)
            </h3>
            <p className="text-[10px] text-neutral-500 mt-0.5">
              Envio agendado usa Cloud Function autenticada ou EmailJS.
            </p>
          </div>
          <div>
            <label htmlFor="alert-email-driver" className="sr-only">
              Provedor de envio de e-mail
            </label>
            <select
              id="alert-email-driver"
              value={alertPrefs.emailDriver}
              onChange={(changeEvent) =>
                onUpdateAlertPrefs({ emailDriver: changeEvent.target.value })
              }
              className="min-h-[34px] bg-neutral-900 border border-white/10 rounded-md px-2 py-1 text-[11px] text-neutral-200"
            >
              <option value="webhook">Webhook / Function</option>
              <option value="emailjs">EmailJS</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="alert-email-destination"
            className="block text-[10px] text-neutral-400 mb-1"
          >
            E-mail de Destino
          </label>
          <input
            id="alert-email-destination"
            type="email"
            placeholder="voce@email.com"
            value={alertPrefs.emailAddress}
            onChange={(changeEvent) =>
              onUpdateAlertPrefs({ emailAddress: changeEvent.target.value })
            }
            className="w-full min-h-[38px] bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
          />
        </div>

        {alertPrefs.emailDriver === 'webhook' && (
          <div className="space-y-2">
            <div>
              <label
                htmlFor="alert-webhook-url"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                URL da Cloud Function / Webhook
              </label>
              <input
                id="alert-webhook-url"
                type="url"
                placeholder="https://sua-funcao.vercel.app/api/send-email-alert"
                value={alertPrefs.webhookUrl}
                onChange={(changeEvent) =>
                  onUpdateAlertPrefs({ webhookUrl: changeEvent.target.value })
                }
                className="w-full min-h-[38px] bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
              />
            </div>
            <div>
              <label
                htmlFor="alert-webhook-secret"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                Chave Secreta (X-PulseFi-Secret)
              </label>
              <input
                id="alert-webhook-secret"
                type="password"
                placeholder="Segredo configurado em WEBHOOK_SECRET"
                value={alertPrefs.webhookSecret || ''}
                onChange={(changeEvent) =>
                  onUpdateAlertPrefs({ webhookSecret: changeEvent.target.value })
                }
                className="w-full min-h-[38px] bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
              />
            </div>
          </div>
        )}

        {alertPrefs.emailDriver === 'emailjs' && (
          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <label
                htmlFor="alert-emailjs-service"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                Service ID
              </label>
              <input
                id="alert-emailjs-service"
                type="text"
                placeholder="service_..."
                value={alertPrefs.emailjsServiceId}
                onChange={(changeEvent) =>
                  onUpdateAlertPrefs({ emailjsServiceId: changeEvent.target.value })
                }
                className="w-full min-h-[38px] bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="alert-emailjs-template"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                Template ID
              </label>
              <input
                id="alert-emailjs-template"
                type="text"
                placeholder="template_..."
                value={alertPrefs.emailjsTemplateId}
                onChange={(changeEvent) =>
                  onUpdateAlertPrefs({ emailjsTemplateId: changeEvent.target.value })
                }
                className="w-full min-h-[38px] bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="alert-emailjs-pubkey"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                Public Key
              </label>
              <input
                id="alert-emailjs-pubkey"
                type="text"
                placeholder="user_..."
                value={alertPrefs.emailjsPublicKey}
                onChange={(changeEvent) =>
                  onUpdateAlertPrefs({ emailjsPublicKey: changeEvent.target.value })
                }
                className="w-full min-h-[38px] bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none"
              />
            </div>
          </div>
        )}

        {emailError && (
          <p role="alert" className="text-[11px] text-rose-400">
            {emailError}
          </p>
        )}

        <button
          type="button"
          onClick={handleSendEmail}
          disabled={isSendingEmail}
          className="w-full min-h-[40px] py-2 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
          {sendEmailButtonLabel}
        </button>
      </div>
    </div>
  );
}

/* ============================================================================
 * Visual state helpers (no ternaries / no else)
 * ========================================================================== */

function resolveModalTabClass(isSelected) {
  if (isSelected) return 'bg-neutral-800 text-white shadow-sm';
  return 'text-neutral-400 hover:text-white';
}

function resolveProviderButtonClass(isSelected) {
  if (isSelected) return 'bg-white text-neutral-950 border-white';
  return 'bg-neutral-900 text-neutral-400 border-white/[0.06] hover:text-white';
}

function resolveSubTabClass(isSelected) {
  if (isSelected) return 'bg-white/10 text-white';
  return 'text-neutral-400 hover:text-white';
}

function resolvePostLoginToast(syncAction) {
  if (syncAction === 'pulled') return 'Conectado! Dados restaurados da nuvem.';
  return 'Conectado! Estado local sincronizado.';
}

function resolveToggleKeysLabel(showProviderKeys) {
  if (showProviderKeys) return 'Ocultar chaves';
  return 'Configurar chaves';
}

function resolveSyncStatusText(syncStatus) {
  if (syncStatus === 'syncing') return 'Sincronizando...';
  if (syncStatus === 'error') return 'Erro na sincronização';
  return 'Sincronizado';
}

function resolveAuthSubmitLabel(isAuthLoading, authMode) {
  if (isAuthLoading) return 'Conectando...';
  if (authMode === 'login') return 'Entrar com E-mail';
  return 'Criar Conta & Sincronizar';
}

function resolveSpinnerClass(isSpinning) {
  if (isSpinning) return 'animate-spin';
  return '';
}

function resolveBrowserToggleToast(isEnabled) {
  if (isEnabled) return 'Alertas locais no navegador ativados!';
  return 'Alertas locais desativados.';
}

function resolveBrowserTestToast(wasDispatched) {
  if (wasDispatched) return 'Notificação de teste disparada!';
  return 'Autorize notificações no navegador para testar.';
}

function resolveBrowserToggleButtonClass(isActive) {
  if (isActive) {
    return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
  }
  return 'bg-neutral-800 text-neutral-300 hover:text-white';
}

function resolveBrowserToggleButtonLabel(isActive) {
  if (isActive) return 'Ativo';
  return 'Ativar';
}

function resolveSendEmailButtonLabel(isSendingEmail) {
  if (isSendingEmail) return 'Enviando...';
  return 'Enviar Resumo por E-mail Agora';
}

function resolveAccountDeletionToast(deletedAuthAccount) {
  if (deletedAuthAccount) {
    return 'Conta e dados excluídos definitivamente da nuvem e do dispositivo.';
  }
  return 'Dados excluídos da nuvem e deste dispositivo.';
}
