import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  ArrowDownToLine,
  Plus,
  ChevronsUpDown,
  Briefcase,
  User,
  Layers,
  Upload,
  FileSpreadsheet,
  FileJson,
  DollarSign,
  RefreshCw,
  Smartphone,
  UserCircle2,
  Bell,
  Eye,
  EyeOff,
  CloudAlert,
} from 'lucide-react';
import { WORKSPACES } from '../domain/constants';
import { formatRateBR } from '../domain/formatters';
import { useClickOutside } from '../hooks/useClickOutside';
import { PulseFiLogo } from './PulseFiLogo';

/**
 * Sticky top bar with brand h1, workspace selector, ⌘K search trigger,
 * USD/BRL popover, cloud/alerts controls, backup menu, and primary CTA.
 */
export function Header({
  activeWorkspace,
  onSelectWorkspace,
  workspaceCounts,
  usdRate,
  isFetchingRate,
  isUsdPopoverOpen,
  setIsUsdPopoverOpen,
  onUpdateUsdRate,
  onFetchLiveUsdRate,
  onFocusSearch,
  onExportCsv,
  onExportJson,
  onTriggerImportJson,
  onOpenAddModal,
  canInstallPwa,
  onInstallPwa,
  cloudSession,
  syncStatus,
  pendingSyncCount = 0,
  onRetryPendingSync,
  isPrivacyMode = false,
  onTogglePrivacyMode,
  hasActiveAlerts,
  onOpenCloudModal,
}) {
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
  const [isBackupMenuOpen, setIsBackupMenuOpen] = useState(false);
  const [rateDraft, setRateDraft] = useState(usdRate.toFixed(2));

  const workspaceMenuRef = useRef(null);
  const backupMenuRef = useRef(null);
  const usdPopoverRef = useRef(null);

  useEffect(() => {
    setRateDraft(usdRate.toFixed(2));
  }, [usdRate]);

  useClickOutside(workspaceMenuRef, isWorkspaceMenuOpen, () =>
    setIsWorkspaceMenuOpen(false)
  );
  useClickOutside(backupMenuRef, isBackupMenuOpen, () =>
    setIsBackupMenuOpen(false)
  );
  useClickOutside(usdPopoverRef, isUsdPopoverOpen, () =>
    setIsUsdPopoverOpen(false)
  );

  const activeWorkspaceLabel = resolveWorkspaceLabel(activeWorkspace);
  const workspaceDotClass = resolveWorkspaceDotClass(activeWorkspace);
  const syncDotClass = resolveSyncDotClass(syncStatus, cloudSession);
  const accountButtonTitle = resolveAccountButtonTitle(cloudSession);
  const accountButtonLabel = resolveAccountButtonLabel(cloudSession);
  const accountButtonClass = resolveAccountButtonClass(cloudSession);
  const refreshIconClass = resolveRefreshSpinnerClass(isFetchingRate);

  const handleManualRateSubmit = (formEvent) => {
    formEvent.preventDefault();
    const parsedRate = parseFloat(String(rateDraft).replace(',', '.'));
    const isValidRate = !isNaN(parsedRate) && parsedRate > 0;
    if (!isValidRate) return;

    onUpdateUsdRate(parsedRate);
    setIsUsdPopoverOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-neutral-950/85 backdrop-blur-md border-b border-white/[0.07] pt-safe">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2">
        {/* Brand & Workspace Switcher */}
        <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
          <div className="flex items-center gap-2 shrink-0">
            <PulseFiLogo className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
            <h1 className="font-semibold text-sm tracking-tight text-white font-display hidden xs:block sm:block">
              Pulse<span className="text-emerald-400">Fi</span>
            </h1>
          </div>

          <div className="h-4 w-px bg-white/10 hidden sm:block" aria-hidden="true" />

          <div ref={workspaceMenuRef} className="relative min-w-0">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={isWorkspaceMenuOpen}
              onClick={() => setIsWorkspaceMenuOpen((previous) => !previous)}
              className="min-h-[38px] sm:min-h-0 max-w-full flex items-center gap-1.5 sm:gap-2 text-xs text-neutral-300 bg-neutral-900 hover:bg-neutral-850 border border-white/[0.08] hover:border-white/15 py-1.5 px-2 sm:px-2.5 rounded-full sm:rounded-md transition-all"
              title="Filtrar por workspace"
            >
              <span className={`w-2 h-2 rounded-full shrink-0 ${workspaceDotClass}`} />
              <span className="font-medium truncate max-w-[120px] sm:max-w-none">
                {activeWorkspaceLabel}
              </span>
              <ChevronsUpDown
                className="w-3 h-3 text-neutral-500 shrink-0"
                aria-hidden="true"
              />
            </button>

            {isWorkspaceMenuOpen && (
              <div
                role="menu"
                aria-label="Selecionar workspace"
                className="absolute left-0 mt-1.5 w-52 bg-neutral-900 border border-white/10 rounded-xl shadow-2xl p-1.5 z-50"
              >
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                  Workspace
                </div>
                {WORKSPACES.map((workspaceOption) => {
                  const isActive = activeWorkspace === workspaceOption.id;
                  const itemClass = resolveDropdownItemClass(isActive);

                  return (
                    <button
                      key={workspaceOption.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onSelectWorkspace(workspaceOption.id);
                        setIsWorkspaceMenuOpen(false);
                      }}
                      className={`w-full min-h-[38px] flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors ${itemClass}`}
                    >
                      <div className="flex items-center gap-2">
                        <WorkspaceOptionIcon workspaceId={workspaceOption.id} />
                        <span>{workspaceOption.label}</span>
                      </div>
                      <span className="text-[10px] font-mono text-neutral-500">
                        {workspaceCounts[workspaceOption.id]}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Search, Exchange Rate, Cloud, Backup & Primary Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onFocusSearch}
            className="hidden lg:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-neutral-900/90 border border-white/[0.08] text-xs text-neutral-400 hover:text-neutral-200 hover:border-white/15 transition-all w-48 text-left"
          >
            <Search className="w-3.5 h-3.5 text-neutral-500" aria-hidden="true" />
            <span className="truncate">Buscar serviço...</span>
            <kbd className="ml-auto font-mono text-[10px] bg-neutral-800 text-neutral-400 px-1.5 py-0.5 rounded border border-white/5">
              ⌘K
            </kbd>
          </button>

          {/* USD/BRL Exchange Rate Popover */}
          <div ref={usdPopoverRef} className="relative hidden sm:block">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={isUsdPopoverOpen}
              aria-label={`Cotação atual do dólar: R$ ${formatRateBR(usdRate)}`}
              onClick={() => setIsUsdPopoverOpen((previous) => !previous)}
              title="Cotação do Dólar (USD → BRL)"
              className="min-h-[38px] sm:h-8 px-2.5 sm:px-2 rounded-lg bg-neutral-900 border border-white/[0.08] hover:bg-neutral-850 hover:border-white/20 transition-all text-[11px] font-mono text-neutral-300 hover:text-white flex items-center gap-1"
            >
              <DollarSign className="w-3 h-3 text-emerald-400" aria-hidden="true" />
              <span>{formatRateBR(usdRate)}</span>
            </button>

            {isUsdPopoverOpen && (
              <div
                role="dialog"
                aria-label="Configurar câmbio USD para BRL"
                className="absolute right-0 mt-1.5 w-60 bg-neutral-900 border border-white/10 rounded-xl shadow-2xl p-3 z-50 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="header-usd-rate-input"
                    className="text-[11px] font-semibold text-white"
                  >
                    Câmbio USD → BRL
                  </label>
                  <button
                    type="button"
                    onClick={onFetchLiveUsdRate}
                    disabled={isFetchingRate}
                    className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${refreshIconClass}`}
                      aria-hidden="true"
                    />
                    Atualizar online
                  </button>
                </div>
                <form onSubmit={handleManualRateSubmit} className="flex gap-1.5">
                  <div className="relative flex-1">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-neutral-500 font-mono">
                      R$
                    </span>
                    <input
                      id="header-usd-rate-input"
                      type="number"
                      step="0.01"
                      min="0.1"
                      value={rateDraft}
                      onChange={(changeEvent) => setRateDraft(changeEvent.target.value)}
                      className="w-full min-h-[38px] bg-neutral-950 border border-white/10 rounded-lg py-1.5 pl-8 pr-2 text-xs font-mono text-white focus:outline-none focus:border-white/40"
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white text-neutral-950 text-xs font-medium hover:bg-neutral-200 transition-colors"
                  >
                    OK
                  </button>
                </form>
                <p className="text-[10px] text-neutral-500 leading-relaxed">
                  Usado para converter assinaturas em US$ nos KPIs e gráficos.
                </p>
              </div>
            )}
          </div>

          {/* Export / Backup Menu */}
          <div ref={backupMenuRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={isBackupMenuOpen}
              aria-label="Exportar CSV ou Backup JSON"
              onClick={() => setIsBackupMenuOpen((previous) => !previous)}
              title="Exportar CSV ou Backup JSON"
              className="min-h-[38px] sm:h-8 px-2.5 rounded-lg bg-neutral-900 border border-white/[0.08] hover:bg-neutral-850 hover:border-white/20 active:scale-[0.98] transition-all text-xs font-medium text-neutral-300 hover:text-white flex items-center gap-1.5"
            >
              <ArrowDownToLine className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
              <span className="hidden sm:inline">Dados</span>
            </button>

            {isBackupMenuOpen && (
              <div
                role="menu"
                aria-label="Opções de exportação e backup"
                className="absolute right-0 mt-1.5 w-52 bg-neutral-900 border border-white/10 rounded-xl shadow-2xl p-1.5 z-50"
              >
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                  Exportar &amp; Backup
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsBackupMenuOpen(false);
                    onExportCsv();
                  }}
                  className="w-full min-h-[38px] flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Exportar Planilha (.csv)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsBackupMenuOpen(false);
                    onExportJson();
                  }}
                  className="w-full min-h-[38px] flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors"
                >
                  <FileJson className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
                  <span>Exportar Backup (.json)</span>
                </button>
                <div className="my-1 border-t border-white/[0.06]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsBackupMenuOpen(false);
                    onTriggerImportJson();
                  }}
                  className="w-full min-h-[38px] flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>Importar Backup (.json)</span>
                </button>
              </div>
            )}
          </div>

          {pendingSyncCount > 0 && onRetryPendingSync && (
            <button
              type="button"
              onClick={onRetryPendingSync}
              title="Algumas alterações não sincronizaram com a nuvem. Clique para reenviar."
              className="min-h-[36px] sm:h-8 px-2.5 rounded-lg bg-amber-500/15 border border-amber-500/30 hover:bg-amber-500/25 text-amber-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <CloudAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {pendingSyncCount} pendente(s) • Reenviar
              </span>
              <span className="sm:hidden">{pendingSyncCount}</span>
            </button>
          )}

          {onTogglePrivacyMode && (
            <button
              type="button"
              onClick={onTogglePrivacyMode}
              aria-pressed={isPrivacyMode}
              aria-label="Alternar Modo Privacidade (Shift+P)"
              title="Modo Privacidade — ocultar valores (Shift+P)"
              className={`min-h-[38px] min-w-[38px] sm:h-8 sm:w-8 sm:min-h-0 sm:min-w-0 rounded-lg border active:scale-[0.98] transition-all flex items-center justify-center ${resolvePrivacyButtonClass(
                isPrivacyMode
              )}`}
            >
              {isPrivacyMode && <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />}
              {!isPrivacyMode && <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenCloudModal('alerts')}
            aria-label="Configurar notificações e alertas por e-mail"
            title="Configurar notificações e alertas por e-mail"
            className="relative min-h-[38px] min-w-[38px] sm:h-8 sm:w-8 sm:min-h-0 sm:min-w-0 rounded-lg bg-neutral-900 border border-white/[0.08] hover:bg-neutral-850 hover:border-white/20 active:scale-[0.98] transition-all text-neutral-400 hover:text-white flex items-center justify-center"
          >
            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
            {hasActiveAlerts && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenCloudModal('cloud')}
            aria-label={accountButtonTitle}
            title={accountButtonTitle}
            className={`relative min-h-[38px] sm:h-8 px-2.5 rounded-lg border active:scale-[0.98] transition-all text-xs font-medium flex items-center gap-1.5 ${accountButtonClass}`}
          >
            <UserCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            {!cloudSession && (
              <>
                <span className="sm:hidden">Entrar</span>
                <span className="hidden sm:inline max-w-[130px] truncate">
                  {accountButtonLabel}
                </span>
              </>
            )}
            {cloudSession && (
              <span className="max-w-[84px] sm:max-w-[130px] truncate">
                {accountButtonLabel}
              </span>
            )}
            {cloudSession && (
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${syncDotClass}`}
                aria-hidden="true"
              />
            )}
          </button>

          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              aria-label="Instalar PulseFi como aplicativo"
              title="Instalar PulseFi como aplicativo"
              className="min-h-[38px] sm:h-8 px-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 hover:bg-emerald-500/25 active:scale-[0.98] transition-all text-xs font-medium text-emerald-300 flex items-center gap-1.5"
            >
              <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Instalar App</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAddModal}
            aria-label="Nova assinatura"
            className="hidden sm:flex h-8 px-3 rounded-lg bg-white hover:bg-neutral-100 active:scale-[0.98] text-neutral-950 font-medium text-xs items-center gap-1.5 shadow-sm transition-all"
          >
            <Plus className="w-3.5 h-3.5 text-neutral-950 stroke-[2.5]" aria-hidden="true" />
            <span>Nova Assinatura</span>
          </button>
        </div>
      </div>
    </header>
  );
}

function WorkspaceOptionIcon({ workspaceId }) {
  if (workspaceId === 'ALL') {
    return <Layers className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />;
  }
  if (workspaceId === 'Pessoal') {
    return <User className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />;
  }
  return <Briefcase className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />;
}

function resolveWorkspaceLabel(activeWorkspace) {
  const matched = WORKSPACES.find((workspace) => workspace.id === activeWorkspace);
  if (matched) return matched.label;
  return 'Pessoal & Trabalho';
}

function resolveWorkspaceDotClass(activeWorkspace) {
  if (activeWorkspace === 'Trabalho') return 'bg-indigo-400';
  return 'bg-emerald-400';
}

function resolveDropdownItemClass(isActive) {
  if (isActive) return 'bg-white/10 text-white font-medium';
  return 'text-neutral-400 hover:text-white hover:bg-white/[0.04]';
}

function resolveSyncDotClass(syncStatus, cloudSession) {
  if (!cloudSession) return 'bg-neutral-500';
  if (syncStatus === 'synced') return 'bg-emerald-400';
  if (syncStatus === 'syncing') return 'bg-amber-400 animate-pulse';
  if (syncStatus === 'error') return 'bg-rose-400';
  return 'bg-neutral-500';
}

function resolveAccountButtonTitle(cloudSession) {
  if (cloudSession) return `Conta conectada: ${cloudSession.email}`;
  return 'Entrar ou criar conta para salvar na nuvem';
}

function resolveAccountButtonLabel(cloudSession) {
  if (cloudSession) return cloudSession.displayName;
  return 'Entrar / Criar conta';
}

function resolveAccountButtonClass(cloudSession) {
  if (cloudSession) {
    return 'bg-neutral-900 border-emerald-500/30 text-neutral-200 hover:bg-neutral-850 hover:border-emerald-400/50 hover:text-white';
  }
  return 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25 hover:text-white';
}

function resolveRefreshSpinnerClass(isFetchingRate) {
  if (isFetchingRate) return 'animate-spin';
  return '';
}

function resolvePrivacyButtonClass(isPrivacyMode) {
  if (isPrivacyMode) {
    return 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25';
  }
  return 'bg-neutral-900 border-white/[0.08] text-neutral-400 hover:text-white hover:bg-neutral-850 hover:border-white/20';
}
