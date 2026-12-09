import { useState, useEffect } from 'react';
import { AlertCircle, Bell, Cloud, KeyRound, X } from 'lucide-react';
import { CLOUD_PROVIDERS } from '../domain/constants';
import { isManagedCloudBuild } from '../services/cloudSyncService';
import { AlertsTab } from './cloud/AlertsTab';
import { CloudAuthForm } from './cloud/CloudAuthForm';
import { CloudProfilePanel } from './cloud/CloudProfilePanel';
import {
  resolveModalTabClass,
  resolveProviderButtonClass,
  resolveToggleKeysLabel,
} from './cloud/cloudModalStyles';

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
  const [showProviderKeys, setShowProviderKeys] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const selectedProvider =
    CLOUD_PROVIDERS.find((provider) => provider.id === cloudConfig.provider) ||
    CLOUD_PROVIDERS[0];
  const showDeveloperConfigPanel = !isManagedCloudBuild();
  const toggleKeysLabel = resolveToggleKeysLabel(showProviderKeys);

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
        <CloudProfilePanel
          session={session}
          cloudConfig={cloudConfig}
          syncStatus={syncStatus}
          lastSyncedAt={lastSyncedAt}
          isAuthLoading={isAuthLoading}
          onSignOut={onSignOut}
          onSyncNow={onSyncNow}
          onUpdateDisplayName={onUpdateDisplayName}
          onDeleteAccountAndData={onDeleteAccountAndData}
          onUpgradeSession={onUpgradeSession}
          onShowToast={onShowToast}
          onError={setErrorMessage}
        />
      )}

      {!session && (
        <CloudAuthForm
          initialAuthMode={initialAuthMode}
          cloudConfig={cloudConfig}
          pendingMfaChallenge={pendingMfaChallenge}
          isAuthLoading={isAuthLoading}
          onSignInWithEmail={onSignInWithEmail}
          onCompleteMfaLogin={onCompleteMfaLogin}
          onCancelMfaLogin={onCancelMfaLogin}
          onSignInWithGoogle={onSignInWithGoogle}
          onOpenPrivacyPolicy={onOpenPrivacyPolicy}
          onShowToast={onShowToast}
          onError={setErrorMessage}
        />
      )}
    </div>
  );
}
