import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { ShieldCheck, SearchX } from 'lucide-react';
import {
  calculateAnnualCashflowProjection,
  calculateCategoryBreakdown,
  calculateFinancialMetrics,
  filterAndSortSubscriptions,
  normalizeSubscription,
} from './domain/subscriptions';
import { formatCurrency, formatRateBR, formatShortDate } from './domain/formatters';
import {
  exportBackupToJson,
  exportSubscriptionsToCsv,
  parseBackupJsonFile,
} from './services/transferService';
import { useSubscriptions } from './hooks/useSubscriptions';
import { useUsdRate } from './hooks/useUsdRate';
import { useMonthlyBudget } from './hooks/useMonthlyBudget';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useCloudAuthSync } from './hooks/useCloudAuthSync';
import { useAlerts } from './hooks/useAlerts';
import { useToast } from './hooks/useToast';
import { Header } from './components/Header';
import { FinancialSummaryCard } from './components/FinancialSummaryCard';
import { UpcomingBillsCard } from './components/UpcomingBillsCard';
import { CategoryDistributionCard } from './components/CategoryDistributionCard';
import { CashflowProjectionCard } from './components/CashflowProjectionCard';
import { SubscriptionFilters } from './components/SubscriptionFilters';
import { SubscriptionRow } from './components/SubscriptionRow';
import { SubscriptionModal } from './components/SubscriptionModal';
import { CloudAccountModal } from './components/CloudAccountModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Toast } from './components/Toast';

/**
 * PulseFi — Orquestrador principal do dashboard.
 * Mantém apenas coordenação de tela; regras de negócio vivem em `src/domain/`
 * e efeitos externos em `src/services/`.
 */
export default function App() {
  const {
    subscriptions,
    saveSubscription,
    deleteSubscription,
    markAsPaid,
    resetToDemo,
    replaceAll,
  } = useSubscriptions();

  const {
    usdRate,
    setUsdRate,
    isFetching: isFetchingRate,
    refreshOnline,
    resetRate,
  } = useUsdRate();

  const { monthlyBudget, updateBudget, resetBudget } = useMonthlyBudget();
  const { canInstall: canInstallPwa, promptInstall } = usePwaInstall();
  const { message: toastMessage, showToast } = useToast();

  const handleApplyRemoteState = useCallback(
    (remote) => {
      if (Array.isArray(remote.subscriptions)) {
        replaceAll(remote.subscriptions.map(normalizeSubscription));
      }
      if (remote.usdRate && !isNaN(Number(remote.usdRate))) {
        setUsdRate(Number(remote.usdRate));
      }
      if (remote.monthlyBudget !== undefined) {
        updateBudget(remote.monthlyBudget);
      }
    },
    [replaceAll, setUsdRate, updateBudget]
  );

  const cloudAuth = useCloudAuthSync({
    subscriptions,
    usdRate,
    monthlyBudget,
    onApplyRemoteState: handleApplyRemoteState,
  });

  const alerts = useAlerts(subscriptions, usdRate);

  // UI view state
  const [activeWorkspace, setActiveWorkspace] = useState('ALL');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMobileTab, setActiveMobileTab] = useState('geral');
  const [isUsdPopoverOpen, setIsUsdPopoverOpen] = useState(false);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState(null);
  const [cloudModalState, setCloudModalState] = useState({
    isOpen: false,
    tab: 'cloud',
  });

  // DOM refs
  const searchInputRef = useRef(null);
  const subsSectionRef = useRef(null);
  const chartSectionRef = useRef(null);
  const fileImportInputRef = useRef(null);

  // Atalho ⌘K / Ctrl+K para focar busca
  useEffect(() => {
    const handleKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Derivados de domínio (memoizados)
  const workspaceCounts = useMemo(
    () => ({
      ALL: subscriptions.length,
      Pessoal: subscriptions.filter((s) => s.workspace === 'Pessoal').length,
      Trabalho: subscriptions.filter((s) => s.workspace === 'Trabalho').length,
    }),
    [subscriptions]
  );

  const workspaceSubscriptions = useMemo(
    () =>
      activeWorkspace === 'ALL'
        ? subscriptions
        : subscriptions.filter((s) => s.workspace === activeWorkspace),
    [subscriptions, activeWorkspace]
  );

  const metrics = useMemo(
    () => calculateFinancialMetrics(workspaceSubscriptions, usdRate),
    [workspaceSubscriptions, usdRate]
  );

  const categoryBreakdown = useMemo(
    () =>
      calculateCategoryBreakdown(
        workspaceSubscriptions,
        metrics.monthlyTotal,
        usdRate
      ),
    [workspaceSubscriptions, metrics.monthlyTotal, usdRate]
  );

  const cashflowProjection = useMemo(
    () => calculateAnnualCashflowProjection(workspaceSubscriptions, usdRate),
    [workspaceSubscriptions, usdRate]
  );

  const filteredSubscriptions = useMemo(
    () =>
      filterAndSortSubscriptions(workspaceSubscriptions, {
        category: activeCategory,
        query: searchQuery,
      }),
    [workspaceSubscriptions, activeCategory, searchQuery]
  );

  // Handlers de ação
  const handleOpenAddModal = () => {
    setEditingSub(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (sub) => {
    setEditingSub(sub);
    setIsModalOpen(true);
  };

  const handleSave = (draft, existingId) => {
    const saved = saveSubscription(draft, existingId);
    setIsModalOpen(false);
    setEditingSub(null);
    showToast(
      existingId
        ? `"${saved.name}" atualizado.`
        : `"${saved.name}" adicionado com sucesso.`
    );
  };

  const handleMarkAsPaid = (sub) => {
    const nextDate = markAsPaid(sub);
    showToast(`"${sub.name}" paga! Próxima cobrança: ${formatShortDate(nextDate)}.`);
  };

  const handleDelete = (sub) => {
    deleteSubscription(sub.id);
    showToast(`"${sub.name}" removido.`);
  };

  const handleResetDemo = () => {
    resetToDemo();
    resetRate();
    resetBudget();
    setActiveWorkspace('ALL');
    setActiveCategory('ALL');
    setSearchQuery('');
    showToast('Dados de demonstração restaurados.');
  };

  const handleUpdateBudget = (nextBudget) => {
    const saved = updateBudget(nextBudget);
    showToast(
      saved
        ? `Meta mensal definida: ${formatCurrency(saved)}`
        : 'Meta de orçamento removida.'
    );
  };

  const handleFetchLiveUsdRate = async () => {
    try {
      const rate = await refreshOnline();
      showToast(`Cotação atualizada: US$ 1 = R$ ${formatRateBR(rate)}`);
    } catch {
      showToast('Não foi possível buscar a cotação online. Edite manualmente.');
    }
  };

  const handleUpdateUsdRate = (rate) => {
    setUsdRate(rate);
    showToast(`Cotação definida: US$ 1 = R$ ${formatRateBR(rate)}`);
  };

  const handleInstallPwa = async () => {
    const accepted = await promptInstall();
    if (accepted) {
      showToast('PulseFi instalado com sucesso!');
    }
  };

  const handleExportCsv = () => {
    if (workspaceSubscriptions.length === 0) {
      showToast('Nenhuma assinatura para exportar.');
      return;
    }
    exportSubscriptionsToCsv(workspaceSubscriptions, usdRate);
    showToast('Arquivo CSV baixado.');
  };

  const handleExportJson = () => {
    exportBackupToJson(subscriptions, usdRate, monthlyBudget);
    showToast('Backup JSON exportado com sucesso.');
  };

  const handleImportJsonFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const {
        subscriptions: imported,
        usdRate: importedRate,
        monthlyBudget: importedBudget,
      } = await parseBackupJsonFile(file);
      replaceAll(imported);
      if (importedRate) setUsdRate(importedRate);
      if (importedBudget !== undefined) updateBudget(importedBudget);
      setActiveWorkspace('ALL');
      setActiveCategory('ALL');
      showToast(`${imported.length} assinatura(s) importada(s) com sucesso!`);
    } catch (err) {
      showToast(err.message || 'Erro ao importar backup JSON.');
    } finally {
      event.target.value = '';
    }
  };

  const handleMobileNav = (tab) => {
    setActiveMobileTab(tab);
    if (tab === 'geral') window.scrollTo({ top: 0, behavior: 'smooth' });
    if (tab === 'planos') subsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (tab === 'analise') chartSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (tab === 'ajustes') handleResetDemo();
  };

  return (
    <div className="bg-neutral-950 text-neutral-200 min-h-screen flex flex-col antialiased selection:bg-neutral-700 selection:text-white">
      <input
        ref={fileImportInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportJsonFile}
        className="hidden"
      />

      <Header
        activeWorkspace={activeWorkspace}
        onSelectWorkspace={setActiveWorkspace}
        workspaceCounts={workspaceCounts}
        usdRate={usdRate}
        isFetchingRate={isFetchingRate}
        isUsdPopoverOpen={isUsdPopoverOpen}
        setIsUsdPopoverOpen={setIsUsdPopoverOpen}
        onUpdateUsdRate={handleUpdateUsdRate}
        onFetchLiveUsdRate={handleFetchLiveUsdRate}
        onFocusSearch={() => searchInputRef.current?.focus()}
        onExportCsv={handleExportCsv}
        onExportJson={handleExportJson}
        onTriggerImportJson={() => fileImportInputRef.current?.click()}
        onResetDemo={handleResetDemo}
        onOpenAddModal={handleOpenAddModal}
        canInstallPwa={canInstallPwa}
        onInstallPwa={handleInstallPwa}
        cloudSession={cloudAuth.session}
        syncStatus={cloudAuth.syncStatus}
        hasActiveAlerts={alerts.alertSummary.count > 0 || alerts.alertPrefs.browserEnabled}
        onOpenCloudModal={(tab) => setCloudModalState({ isOpen: true, tab })}
      />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-28 lg:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Coluna Esquerda: KPIs, Orçamento, Alertas e Distribuição */}
          <aside className="lg:col-span-4 space-y-5 sm:space-y-6">
            <FinancialSummaryCard
              metrics={metrics}
              activeWorkspace={activeWorkspace}
              usdRate={usdRate}
              monthlyBudget={monthlyBudget}
              onUpdateBudget={handleUpdateBudget}
              onAdjustRate={() => setIsUsdPopoverOpen(true)}
            />

            <UpcomingBillsCard
              upcoming={metrics.upcoming}
              onMarkAsPaid={handleMarkAsPaid}
            />

            <CategoryDistributionCard
              breakdown={categoryBreakdown}
              monthlyTotal={metrics.monthlyTotal}
              sectionRef={chartSectionRef}
            />

            <div className="p-3.5 rounded-xl border border-white/[0.05] bg-neutral-950 flex items-center gap-3 text-xs text-neutral-400">
              <div className="w-8 h-8 rounded-lg bg-neutral-900 border border-white/5 flex items-center justify-center text-neutral-300 shrink-0">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <p className="text-neutral-300 font-medium text-[11px]">
                  PWA Offline + Backup JSON
                </p>
                <p className="text-[10px] text-neutral-500">
                  Instalável no celular/desktop com backup portátil no menu Dados.
                </p>
              </div>
            </div>
          </aside>

          {/* Coluna Direita: Fluxo de Caixa 12 Meses, Filtros e Lista */}
          <section ref={subsSectionRef} className="lg:col-span-8 space-y-4">
            <CashflowProjectionCard
              projection={cashflowProjection}
              monthlyBudget={monthlyBudget}
            />

            <SubscriptionFilters
              searchInputRef={searchInputRef}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              activeCategory={activeCategory}
              onCategoryChange={setActiveCategory}
              visibleCount={filteredSubscriptions.length}
            />

            {filteredSubscriptions.length > 0 ? (
              <div className="space-y-2">
                {filteredSubscriptions.map((sub) => (
                  <SubscriptionRow
                    key={sub.id}
                    subscription={sub}
                    usdRate={usdRate}
                    onMarkAsPaid={handleMarkAsPaid}
                    onEdit={handleOpenEditModal}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-12 px-4 bg-neutral-900/40 rounded-xl border border-dashed border-white/10">
                <div className="w-10 h-10 mx-auto rounded-lg bg-neutral-800/80 flex items-center justify-center text-neutral-400 mb-3">
                  <SearchX className="w-5 h-5" />
                </div>
                <h4 className="text-xs font-semibold text-neutral-200">
                  Nenhuma assinatura encontrada
                </h4>
                <p className="text-[11px] text-neutral-500 mt-1 max-w-xs mx-auto">
                  Nenhum resultado corresponde aos filtros ou workspace selecionado.
                </p>
                <div className="mt-3 flex items-center justify-center gap-3">
                  {activeWorkspace !== 'ALL' && (
                    <button
                      onClick={() => setActiveWorkspace('ALL')}
                      className="text-xs text-emerald-400 hover:text-emerald-300 underline font-medium"
                    >
                      Ver todos os workspaces
                    </button>
                  )}
                  <button
                    onClick={handleResetDemo}
                    className="text-xs text-neutral-300 hover:text-white underline font-medium"
                  >
                    Recarregar demo
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      <MobileBottomNav
        activeTab={activeMobileTab}
        onNavigate={handleMobileNav}
        onOpenAddModal={handleOpenAddModal}
      />

      <SubscriptionModal
        isOpen={isModalOpen}
        editingSub={editingSub}
        defaultWorkspace={activeWorkspace}
        usdRate={usdRate}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSave}
      />

      <CloudAccountModal
        isOpen={cloudModalState.isOpen}
        initialTab={cloudModalState.tab}
        onClose={() => setCloudModalState((prev) => ({ ...prev, isOpen: false }))}
        cloudAuth={cloudAuth}
        alerts={alerts}
        onShowToast={showToast}
      />

      <Toast message={toastMessage} />
    </div>
  );
}
