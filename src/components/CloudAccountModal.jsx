import React, { useState } from 'react';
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
} from 'lucide-react';
import { CLOUD_PROVIDERS } from '../domain/constants';

function CloudTab({
  cloudConfig,
  onUpdateCloudConfig,
  session,
  syncStatus,
  lastSyncedAt,
  isAuthLoading,
  onSignInWithEmail,
  onSignInWithGoogle,
  onSignOut,
  onSyncNow,
  onShowToast,
}) {
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showProviderKeys, setShowProviderKeys] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);

  const handleAuthSubmit = async (event) => {
    event.preventDefault();
    setErrorMsg(null);
    try {
      const res = await onSignInWithEmail(email, password, authMode === 'signup');
      onShowToast(
        res.action === 'pulled'
          ? 'Conectado! Dados restaurados da nuvem.'
          : 'Conectado! Estado local sincronizado.'
      );
      setEmail('');
      setPassword('');
    } catch (err) {
      setErrorMsg(err.message || 'Falha na autenticação.');
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    try {
      const res = await onSignInWithGoogle();
      if (!res?.redirected) {
        onShowToast('Conectado com Google!');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Erro ao conectar com Google.');
    }
  };

  const handleManualSync = async () => {
    setErrorMsg(null);
    try {
      await onSyncNow();
      onShowToast('Sincronização concluída!');
    } catch (err) {
      setErrorMsg(err.message || 'Erro ao sincronizar.');
    }
  };

  const selectedProvider =
    CLOUD_PROVIDERS.find((p) => p.id === cloudConfig.provider) ||
    CLOUD_PROVIDERS[0];

  return (
    <div className="space-y-4">
      {/* Seletor de Provedor Plugável */}
      <div className="bg-neutral-950/80 border border-white/[0.07] rounded-xl p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-neutral-300">
            Provedor de Nuvem (Plugável)
          </span>
          {cloudConfig.provider !== 'local' && (
            <button
              type="button"
              onClick={() => setShowProviderKeys((prev) => !prev)}
              className="text-[11px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
            >
              <KeyRound className="w-3 h-3" />
              {showProviderKeys ? 'Ocultar chaves' : 'Configurar chaves'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {CLOUD_PROVIDERS.map((p) => {
            const active = cloudConfig.provider === p.id;
            return (
              <button
                key={p.id}
                type="button"
                disabled={Boolean(session)}
                onClick={() => {
                  onUpdateCloudConfig({ ...cloudConfig, provider: p.id });
                  setShowProviderKeys(p.id !== 'local');
                  setErrorMsg(null);
                }}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-medium border transition-all disabled:opacity-60 ${
                  active
                    ? 'bg-white text-neutral-950 border-white'
                    : 'bg-neutral-900 text-neutral-400 border-white/[0.06] hover:text-white'
                }`}
              >
                {p.id === 'local'
                  ? 'Local/Demo'
                  : p.id === 'firebase'
                  ? 'Firebase'
                  : 'Supabase'}
              </button>
            );
          })}
        </div>

        <p className="text-[10px] text-neutral-500">
          {selectedProvider.description}
          {session && ' (Saia da conta atual para trocar de provedor.)'}
        </p>

        {/* Campos de credenciais runtime para Firebase ou Supabase */}
        {showProviderKeys && cloudConfig.provider === 'firebase' && (
          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            <input
              type="text"
              placeholder="VITE_FIREBASE_API_KEY"
              value={cloudConfig.firebaseApiKey}
              onChange={(e) =>
                onUpdateCloudConfig({
                  ...cloudConfig,
                  firebaseApiKey: e.target.value.trim(),
                })
              }
              className="w-full bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
            />
            <input
              type="text"
              placeholder="VITE_FIREBASE_PROJECT_ID"
              value={cloudConfig.firebaseProjectId}
              onChange={(e) =>
                onUpdateCloudConfig({
                  ...cloudConfig,
                  firebaseProjectId: e.target.value.trim(),
                })
              }
              className="w-full bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
            />
          </div>
        )}

        {showProviderKeys && cloudConfig.provider === 'supabase' && (
          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            <input
              type="url"
              placeholder="https://seu-projeto.supabase.co"
              value={cloudConfig.supabaseUrl}
              onChange={(e) =>
                onUpdateCloudConfig({
                  ...cloudConfig,
                  supabaseUrl: e.target.value.trim(),
                })
              }
              className="w-full bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
            />
            <input
              type="text"
              placeholder="Supabase Anon Key"
              value={cloudConfig.supabaseAnonKey}
              onChange={(e) =>
                onUpdateCloudConfig({
                  ...cloudConfig,
                  supabaseAnonKey: e.target.value.trim(),
                })
              }
              className="w-full bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
            />
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-300 text-[11px] flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Estado Logado vs Formulário de Login */}
      {session ? (
        <div className="bg-neutral-950/70 border border-emerald-500/25 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-semibold text-white truncate">
                  {session.displayName}
                </span>
                <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
                  {session.provider}
                </span>
              </div>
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
              className="px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-white/10 text-neutral-300 hover:text-rose-400 text-[11px] flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair
            </button>
          </div>

          <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[11px]">
            <span className="text-neutral-400">
              Status:{' '}
              <strong className="text-emerald-400">
                {syncStatus === 'syncing'
                  ? 'Sincronizando...'
                  : syncStatus === 'error'
                  ? 'Erro na sincronização'
                  : 'Sincronizado'}
              </strong>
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
              className="inline-flex items-center gap-1 text-white hover:text-emerald-300 font-medium disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3 h-3 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
              />
              Sincronizar
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  authMode === 'login'
                    ? 'bg-white/10 text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('signup')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  authMode === 'signup'
                    ? 'bg-white/10 text-white'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Criar Conta
              </button>
            </div>
            <span className="text-[10px] text-neutral-500 flex items-center gap-1">
              <CloudOff className="w-3 h-3" /> Modo Convidado Local
            </span>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-2.5">
            <input
              type="email"
              required
              placeholder="seu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-neutral-950 border border-white/10 rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
            />
            {cloudConfig.provider !== 'local' && (
              <input
                type="password"
                required
                minLength={6}
                placeholder="Senha (mín. 6 caracteres)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-neutral-950 border border-white/10 rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
              />
            )}
            <button
              type="submit"
              disabled={isAuthLoading}
              className="w-full py-2 rounded-lg bg-white hover:bg-neutral-200 text-neutral-950 font-medium text-xs transition-all disabled:opacity-50"
            >
              {isAuthLoading
                ? 'Conectando...'
                : authMode === 'login'
                ? 'Entrar com E-mail'
                : 'Criar Conta & Sincronizar'}
            </button>
          </form>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isAuthLoading}
            className="w-full py-2 rounded-lg bg-neutral-950 border border-white/10 hover:border-white/25 text-xs font-medium text-neutral-200 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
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
    const res = await onToggleBrowserAlerts();
    if (res.permission === 'unsupported') {
      onShowToast('Este navegador não suporta notificações nativas.');
      return;
    }
    if (res.permission === 'denied') {
      onShowToast('Permissão bloqueada nas configurações do navegador.');
      return;
    }
    onShowToast(
      res.enabled
        ? 'Alertas locais no navegador ativados!'
        : 'Alertas locais desativados.'
    );
  };

  const handleTestBrowser = async () => {
    const sent = await onTestBrowserAlert();
    onShowToast(
      sent
        ? 'Notificação de teste disparada!'
        : 'Autorize notificações no navegador para testar.'
    );
  };

  const handleSendEmail = async () => {
    setEmailError(null);
    try {
      const summary = await onSendEmailAlertNow();
      onShowToast(`Resumo enviado (${summary.count} cobranças)!`);
    } catch (err) {
      setEmailError(err.message || 'Falha ao enviar e-mail.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Notificações Locais no Navegador */}
      <div className="bg-neutral-950/80 border border-white/[0.07] rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-amber-400" />
              Notificações no Navegador
            </h4>
            <p className="text-[10px] text-neutral-500 mt-0.5">
              Alerta diário ao abrir o PulseFi com faturas próximas.
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleBrowser}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${
              alertPrefs.browserEnabled && permission === 'granted'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : 'bg-neutral-800 text-neutral-300 hover:text-white'
            }`}
          >
            {alertPrefs.browserEnabled && permission === 'granted'
              ? 'Ativo'
              : 'Ativar'}
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-[11px]">
          <label className="text-neutral-400 flex items-center gap-2">
            <span>Avisar com antecedência de:</span>
            <select
              value={alertPrefs.daysBefore}
              onChange={(e) =>
                onUpdateAlertPrefs({ daysBefore: Number(e.target.value) })
              }
              className="bg-neutral-900 border border-white/10 rounded-md px-2 py-0.5 text-white text-[11px]"
            >
              <option value={3}>3 dias</option>
              <option value={5}>5 dias</option>
              <option value={7}>7 dias</option>
            </select>
          </label>
          <button
            type="button"
            onClick={handleTestBrowser}
            className="text-emerald-400 hover:text-emerald-300 font-medium"
          >
            Testar agora
          </button>
        </div>

        <p className="text-[10px] text-neutral-500">
          Resumo atual: <span className="text-neutral-300">{alertSummary.title}</span>
        </p>
      </div>

      {/* Alertas por E-mail (Webhook / Cloud Function / EmailJS) */}
      <div className="bg-neutral-950/80 border border-white/[0.07] rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-indigo-400" />
              Alertas por E-mail (Plugável)
            </h4>
            <p className="text-[10px] text-neutral-500 mt-0.5">
              Envio automático agendado requer Cloud Function / Edge Function.
            </p>
          </div>
          <select
            value={alertPrefs.emailDriver}
            onChange={(e) =>
              onUpdateAlertPrefs({ emailDriver: e.target.value })
            }
            className="bg-neutral-900 border border-white/10 rounded-md px-2 py-1 text-[11px] text-neutral-200"
          >
            <option value="webhook">Webhook / Function</option>
            <option value="emailjs">EmailJS</option>
          </select>
        </div>

        <input
          type="email"
          placeholder="E-mail de destino (ex: voce@email.com)"
          value={alertPrefs.emailAddress}
          onChange={(e) =>
            onUpdateAlertPrefs({ emailAddress: e.target.value })
          }
          className="w-full bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
        />

        {alertPrefs.emailDriver === 'webhook' ? (
          <input
            type="url"
            placeholder="URL da Cloud Function / Edge Function / Webhook"
            value={alertPrefs.webhookUrl}
            onChange={(e) =>
              onUpdateAlertPrefs({ webhookUrl: e.target.value })
            }
            className="w-full bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
          />
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            <input
              type="text"
              placeholder="Service ID"
              value={alertPrefs.emailjsServiceId}
              onChange={(e) =>
                onUpdateAlertPrefs({ emailjsServiceId: e.target.value })
              }
              className="bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none"
            />
            <input
              type="text"
              placeholder="Template ID"
              value={alertPrefs.emailjsTemplateId}
              onChange={(e) =>
                onUpdateAlertPrefs({ emailjsTemplateId: e.target.value })
              }
              className="bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none"
            />
            <input
              type="text"
              placeholder="Public Key"
              value={alertPrefs.emailjsPublicKey}
              onChange={(e) =>
                onUpdateAlertPrefs({ emailjsPublicKey: e.target.value })
              }
              className="bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none"
            />
          </div>
        )}

        {emailError && (
          <p className="text-[11px] text-rose-400">{emailError}</p>
        )}

        <button
          type="button"
          onClick={handleSendEmail}
          disabled={isSendingEmail}
          className="w-full py-2 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" />
          {isSendingEmail ? 'Enviando...' : 'Enviar Resumo por E-mail Agora'}
        </button>
      </div>
    </div>
  );
}

/**
 * Modal de Conta, Sincronização em Nuvem (híbrida) e Alertas/Notificações.
 */
export function CloudAccountModal({
  isOpen,
  initialTab = 'cloud',
  onClose,
  cloudAuth,
  alerts,
  onShowToast,
}) {
  const [activeTab, setActiveTab] = useState(initialTab);

  React.useEffect(() => {
    if (isOpen) setActiveTab(initialTab);
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-md rounded-t-2xl sm:rounded-xl shadow-2xl p-5 overflow-hidden max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h3 className="text-sm font-semibold text-white tracking-tight flex items-center gap-2">
              <Cloud className="w-4 h-4 text-emerald-400" />
              Nuvem &amp; Alertas
            </h3>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Sincronize entre dispositivos e configure avisos automáticos
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-1 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1.5 bg-neutral-950 p-1 rounded-lg border border-white/[0.06] my-4">
          <button
            type="button"
            onClick={() => setActiveTab('cloud')}
            className={`py-1.5 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'cloud'
                ? 'bg-neutral-800 text-white shadow-sm'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            Conta &amp; Sync
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('alerts')}
            className={`py-1.5 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'alerts'
                ? 'bg-neutral-800 text-white shadow-sm'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            Alertas &amp; E-mail
          </button>
        </div>

        {activeTab === 'cloud' ? (
          <CloudTab
            cloudConfig={cloudAuth.cloudConfig}
            onUpdateCloudConfig={cloudAuth.updateCloudConfig}
            session={cloudAuth.session}
            syncStatus={cloudAuth.syncStatus}
            lastSyncedAt={cloudAuth.lastSyncedAt}
            isAuthLoading={cloudAuth.isAuthLoading}
            onSignInWithEmail={cloudAuth.signInWithEmail}
            onSignInWithGoogle={cloudAuth.signInWithGoogle}
            onSignOut={cloudAuth.signOut}
            onSyncNow={cloudAuth.syncNow}
            onShowToast={onShowToast}
          />
        ) : (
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
