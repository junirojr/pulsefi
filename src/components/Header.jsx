import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  ArrowDownToLine,
  RotateCcw,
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
  Cloud,
  Bell,
} from 'lucide-react';
import { WORKSPACES } from '../domain/constants';
import { formatRateBR } from '../domain/formatters';
import { useClickOutside } from '../hooks/useClickOutside';
import { PulseFiLogo } from './PulseFiLogo';

/**
 * Barra superior estilo Linear/Stripe: marca, seletor de workspace,
 * atalho ⌘K, câmbio USD/BRL, menu de backup/exportação e CTA principal.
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
  onResetDemo,
  onOpenAddModal,
  canInstallPwa,
  onInstallPwa,
  cloudSession,
  syncStatus,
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

  const activeWorkspaceLabel =
    WORKSPACES.find((w) => w.id === activeWorkspace)?.label ||
    'Pessoal & Trabalho';

  const handleManualRateSubmit = (event) => {
    event.preventDefault();
    const parsed = parseFloat(String(rateDraft).replace(',', '.'));
    if (!isNaN(parsed) && parsed > 0) {
      onUpdateUsdRate(parsed);
      setIsUsdPopoverOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-neutral-950/85 backdrop-blur-md border-b border-white/[0.07] pt-safe">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-2">
        {/* Brand & Workspace Switcher */}
        <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <PulseFiLogo className="w-8 h-8 shrink-0" />
            <span className="font-semibold text-sm tracking-tight text-white font-display">
              Pulse<span className="text-emerald-400">Fi</span>
            </span>
          </div>

          <div className="h-4 w-px bg-white/10 hidden sm:block" />

          <div ref={workspaceMenuRef} className="relative">
            <button
              onClick={() => setIsWorkspaceMenuOpen((prev) => !prev)}
              className="flex items-center gap-2 text-xs text-neutral-300 bg-neutral-900 hover:bg-neutral-850 border border-white/[0.08] hover:border-white/15 py-1.5 px-2.5 rounded-full sm:rounded-md transition-all"
              title="Filtrar por workspace"
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  activeWorkspace === 'Trabalho'
                    ? 'bg-indigo-400'
                    : 'bg-emerald-400'
                }`}
              />
              <span className="font-medium truncate max-w-[105px] sm:max-w-none">
                {activeWorkspaceLabel}
              </span>
              <ChevronsUpDown className="w-3 h-3 text-neutral-500 ml-0.5 shrink-0" />
            </button>

            {isWorkspaceMenuOpen && (
              <div className="absolute left-0 mt-1.5 w-52 bg-neutral-900 border border-white/10 rounded-xl shadow-2xl p-1.5 z-50">
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                  Workspace
                </div>
                {WORKSPACES.map((ws) => {
                  const isActive = activeWorkspace === ws.id;
                  return (
                    <button
                      key={ws.id}
                      onClick={() => {
                        onSelectWorkspace(ws.id);
                        setIsWorkspaceMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors ${
                        isActive
                          ? 'bg-white/10 text-white font-medium'
                          : 'text-neutral-400 hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {ws.id === 'ALL' && (
                          <Layers className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        {ws.id === 'Pessoal' && (
                          <User className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        {ws.id === 'Trabalho' && (
                          <Briefcase className="w-3.5 h-3.5 text-indigo-400" />
                        )}
                        <span>{ws.label}</span>
                      </div>
                      <span className="text-[10px] font-mono text-neutral-500">
                        {workspaceCounts[ws.id]}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Quick Search, Exchange Rate & Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            onClick={onFocusSearch}
            className="hidden lg:flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-neutral-900/90 border border-white/[0.08] text-xs text-neutral-400 hover:text-neutral-200 hover:border-white/15 transition-all w-48 text-left"
          >
            <Search className="w-3.5 h-3.5 text-neutral-500" />
            <span className="truncate">Buscar serviço...</span>
            <kbd className="ml-auto font-mono text-[10px] bg-neutral-800 text-neutral-400 px-1.5 py-0.5 rounded border border-white/5">
              ⌘K
            </kbd>
          </button>

          {/* USD/BRL Rate Popover */}
          <div ref={usdPopoverRef} className="relative">
            <button
              onClick={() => setIsUsdPopoverOpen((prev) => !prev)}
              title="Cotação do Dólar (USD → BRL)"
              className="h-8 px-2 rounded-lg bg-neutral-900 border border-white/[0.08] hover:bg-neutral-850 hover:border-white/20 transition-all text-[11px] font-mono text-neutral-300 hover:text-white flex items-center gap-1"
            >
              <DollarSign className="w-3 h-3 text-emerald-400" />
              <span>{formatRateBR(usdRate)}</span>
            </button>

            {isUsdPopoverOpen && (
              <div className="absolute right-0 mt-1.5 w-60 bg-neutral-900 border border-white/10 rounded-xl shadow-2xl p-3 z-50 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-white">
                    Câmbio USD → BRL
                  </span>
                  <button
                    type="button"
                    onClick={onFetchLiveUsdRate}
                    disabled={isFetchingRate}
                    className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${isFetchingRate ? 'animate-spin' : ''}`}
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
                      type="number"
                      step="0.01"
                      min="0.1"
                      value={rateDraft}
                      onChange={(e) => setRateDraft(e.target.value)}
                      className="w-full bg-neutral-950 border border-white/10 rounded-lg py-1.5 pl-8 pr-2 text-xs font-mono text-white focus:outline-none focus:border-white/40"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded-lg bg-white text-neutral-950 text-xs font-medium hover:bg-neutral-200 transition-colors"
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
              onClick={() => setIsBackupMenuOpen((prev) => !prev)}
              title="Exportar CSV ou Backup JSON"
              className="h-8 px-2.5 rounded-lg bg-neutral-900 border border-white/[0.08] hover:bg-neutral-850 hover:border-white/20 active:scale-[0.98] transition-all text-xs font-medium text-neutral-300 hover:text-white flex items-center gap-1.5"
            >
              <ArrowDownToLine className="w-3.5 h-3.5 text-neutral-400" />
              <span className="hidden sm:inline">Dados</span>
            </button>

            {isBackupMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-52 bg-neutral-900 border border-white/10 rounded-xl shadow-2xl p-1.5 z-50">
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-500">
                  Exportar &amp; Backup
                </div>
                <button
                  onClick={() => {
                    setIsBackupMenuOpen(false);
                    onExportCsv();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Exportar Planilha (.csv)</span>
                </button>
                <button
                  onClick={() => {
                    setIsBackupMenuOpen(false);
                    onExportJson();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors"
                >
                  <FileJson className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Exportar Backup (.json)</span>
                </button>
                <div className="my-1 border-t border-white/[0.06]" />
                <button
                  onClick={() => {
                    setIsBackupMenuOpen(false);
                    onTriggerImportJson();
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>Importar Backup (.json)</span>
                </button>
              </div>
            )}
          </div>

          <button
            onClick={() => onOpenCloudModal('alerts')}
            title="Configurar notificações e alertas por e-mail"
            className="relative h-8 w-8 rounded-lg bg-neutral-900 border border-white/[0.08] hover:bg-neutral-850 hover:border-white/20 active:scale-[0.98] transition-all text-neutral-400 hover:text-white flex items-center justify-center"
          >
            <Bell className="w-3.5 h-3.5" />
            {hasActiveAlerts && (
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
            )}
          </button>

          <button
            onClick={() => onOpenCloudModal('cloud')}
            title={
              cloudSession
                ? `Conectado como ${cloudSession.email}`
                : 'Entrar e sincronizar na nuvem'
            }
            className="h-8 px-2.5 rounded-lg bg-neutral-900 border border-white/[0.08] hover:bg-neutral-850 hover:border-white/20 active:scale-[0.98] transition-all text-xs font-medium text-neutral-300 hover:text-white flex items-center gap-1.5"
          >
            <Cloud
              className={`w-3.5 h-3.5 ${
                syncStatus === 'synced'
                  ? 'text-emerald-400'
                  : syncStatus === 'syncing'
                  ? 'text-amber-400 animate-pulse'
                  : syncStatus === 'error'
                  ? 'text-rose-400'
                  : 'text-neutral-400'
              }`}
            />
            <span className="hidden md:inline max-w-[90px] truncate">
              {cloudSession ? cloudSession.displayName : 'Nuvem'}
            </span>
          </button>

          <button
            onClick={onResetDemo}
            title="Restaurar dados demo"
            className="h-8 w-8 rounded-lg bg-neutral-900 border border-white/[0.08] hover:bg-neutral-850 hover:border-white/20 active:scale-[0.98] transition-all text-neutral-400 hover:text-neutral-200 flex items-center justify-center"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {canInstallPwa && (
            <button
              onClick={onInstallPwa}
              title="Instalar PulseFi como aplicativo"
              className="h-8 px-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 hover:bg-emerald-500/25 active:scale-[0.98] transition-all text-xs font-medium text-emerald-300 flex items-center gap-1.5"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Instalar App</span>
            </button>
          )}

          <button
            onClick={onOpenAddModal}
            className="h-8 px-2.5 sm:px-3 rounded-lg bg-white hover:bg-neutral-100 active:scale-[0.98] text-neutral-950 font-medium text-xs flex items-center gap-1.5 shadow-sm transition-all"
          >
            <Plus className="w-3.5 h-3.5 text-neutral-950 stroke-[2.5]" />
            <span className="hidden sm:inline">Nova Assinatura</span>
          </button>
        </div>
      </div>
    </header>
  );
}
