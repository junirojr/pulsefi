import {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  Suspense,
  lazy,
} from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
import {
  calculateAnnualCashflowProjection,
  calculateCategoryBreakdown,
  calculateFinancialMetrics,
  filterAndSortSubscriptions,
  normalizeSubscription,
} from './domain/subscriptions';
import {
  calculatePausedSavings,
  calculatePaymentMethodBreakdown,
  calculatePersonalInflation,
  findTopBudgetVillain,
} from './domain/insights';
import { DEFAULT_PAYMENT_METHOD, STORAGE_KEYS } from './domain/constants';
import {
  calculateMonthlyLedgerMetrics,
  calculatePlannedVsActualByCategory,
} from './domain/ledger';
import { buildMonthlyReportSnapshot } from './domain/monthlyReport';
import { detectRecurringSuggestions } from './domain/recurrenceDetection';
import { analyzeStatementIntelligence } from './domain/statementIntelligence';
import {
  buildConsolidated12MonthCashflow,
  buildLedger6MonthEvolution,
  buildLedgerCategoryDistribution,
  calculateConsolidatedKpis,
} from './domain/consolidatedDashboard';
import { findReconciliationMatches } from './domain/reconciliation';
import { calculateMonthOverMonthComparison } from './domain/monthlyComparison';
import { buildCompactFinancialContext } from './domain/aiAssistant';
import {
  buildNextStepsChecklist,
  hasAnyFinancialData,
  shouldShowFirstRunGuide,
} from './domain/onboarding';
import { formatCurrency, formatRateBR, formatShortDate } from './domain/formatters';
import {
  resolveBillToggleToast,
  resolveBudgetSavedToastMessage,
  resolveCleanedUrl,
  resolveDebtEntrySavedToast,
  resolveImportedTargetMonth,
  resolveIncomeToggleToast,
  resolveInstallmentToggleToast,
  resolveNextInstallmentTargetStatus,
  resolveRecurringFundingSource,
  resolveSavedToastMessage,
  resolveStatusToastMessage,
  selectSubscriptionsByWorkspace,
} from './domain/appHelpers';
import {
  exportBackupToJson,
  exportSubscriptionsToCsv,
  parseBackupJsonFile,
} from './services/transferService';
import {
  readStorageJSON,
  removeStorageKey,
  writeStorageJSON,
} from './services/storageService';
import { inspectAuthRedirectStatus } from './services/cloudSyncService';
import { useSubscriptions } from './hooks/useSubscriptions';
import { useCustomCategories } from './hooks/useCustomCategories';
import { useMonthlyHistory } from './hooks/useMonthlyHistory';
import { useMonthlyCashflow } from './hooks/useMonthlyCashflow';
import { useLedger } from './hooks/useLedger';
import { useDebts } from './hooks/useDebts';
import { useSavingsGoals } from './hooks/useSavingsGoals';
import { useCategorizationRules } from './hooks/useCategorizationRules';
import { useInvestments } from './hooks/useInvestments';
import { useUsdRate } from './hooks/useUsdRate';
import { useMonthlyBudget } from './hooks/useMonthlyBudget';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useCloudAuthSync } from './hooks/useCloudAuthSync';
import { useAlerts } from './hooks/useAlerts';
import { useToast } from './hooks/useToast';
import { usePrivacyMode } from './hooks/usePrivacyMode';
import { useSyncStatus } from './hooks/useSyncStatus';
import { useCreditCards } from './hooks/useCreditCards';
import { useCategoryBudgets } from './hooks/useCategoryBudgets';
import { useWave9State } from './hooks/useWave9State';
import { useAiAssistant } from './hooks/useAiAssistant';
import { useAppModals } from './hooks/useAppModals';
import { Header } from './components/Header';
import { FinancialSummaryCard } from './components/FinancialSummaryCard';
import { UpcomingBillsCard } from './components/UpcomingBillsCard';
import { FirstRunGuideScreen } from './components/FirstRunGuideScreen';
import { NextStepsChecklistBar } from './components/NextStepsChecklistBar';
import { InstallAppBanner } from './components/InstallAppBanner';
import { GuestModeBanner } from './components/GuestModeBanner';
import { WelcomeHeroChecklist } from './components/WelcomeHeroChecklist';
import { ProjectedSurplusCard } from './components/ProjectedSurplusCard';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Toast } from './components/Toast';
import { MainNavigationTabs } from './components/layout/MainNavigationTabs';
import { AppModalsHost } from './components/layout/AppModalsHost';
import { DashboardTabView } from './components/views/DashboardTabView';
import { SubscriptionsTabView } from './components/views/SubscriptionsTabView';

const CategoryDistributionCard = lazy(() =>
  import('./components/CategoryDistributionCard')
);
const BillingCalendarCard = lazy(() =>
  import('./components/BillingCalendarCard')
);
const MonthlyCashflowPanel = lazy(() =>
  import('./components/MonthlyCashflowPanel')
);
const LedgerPanel = lazy(() => import('./components/LedgerPanel'));
const InvestmentsPanel = lazy(() =>
  import('./components/InvestmentsPanel')
);
const CreditCardsPanel = lazy(() =>
  import('./components/CreditCardsPanel').then((mod) => ({
    default: mod.CreditCardsPanel,
  }))
);
const ReconciliationCard = lazy(() =>
  import('./components/ReconciliationCard').then((mod) => ({
    default: mod.ReconciliationCard,
  }))
);
const SharedExpensesCard = lazy(() =>
  import('./components/SharedExpensesCard').then((mod) => ({
    default: mod.SharedExpensesCard,
  }))
);
const QuickTextEntryBar = lazy(() =>
  import('./components/QuickTextEntryBar').then((mod) => ({
    default: mod.QuickTextEntryBar,
  }))
);
const DebtsPanel = lazy(() => import('./components/DebtsPanel'));
const GoalsPanel = lazy(() => import('./components/GoalsPanel'));

/**
 * Top-level view orchestrator for PulseFi.
 * Composes pure domain projections, side-effect hooks, and accessible UI sections.
 */
export default function App() {
  const {
    subscriptions,
    saveSubscription,
    updateSubscriptionStatus,
    deleteSubscription,
    restoreSubscription,
    markAsPaid,
    clearAll,
    replaceAll,
  } = useSubscriptions();

  const {
    allCategories,
    categoryMetaMap,
    addCategory,
    clearCustomCategories,
  } = useCustomCategories(subscriptions);

  const {
    usdRate,
    setUsdRate,
    isFetching: isFetchingRate,
    refreshOnline,
    resetRate,
  } = useUsdRate();

  const { monthlyBudget, updateBudget, clearBudget } = useMonthlyBudget();
  const {
    canInstall: canInstallPwa,
    isIosInstallable,
    promptInstall,
  } = usePwaInstall();
  const { toast, showToast, dismissToast } = useToast();
  const alerts = useAlerts(subscriptions, usdRate);

  const allPausedSavings = useMemo(
    () => calculatePausedSavings(subscriptions, usdRate),
    [subscriptions, usdRate]
  );

  const allMetrics = useMemo(
    () => calculateFinancialMetrics(subscriptions, usdRate),
    [subscriptions, usdRate]
  );

  const { history: monthlyHistory, clearHistory: clearMonthlyHistory } =
    useMonthlyHistory({
      monthlyTotal: allMetrics.monthlyTotal,
      savedMonthly: allPausedSavings.monthlySaved,
      activeCount: allMetrics.count,
      pausedCount: allMetrics.pausedCount,
    });

  const handleApplyRemoteState = useCallback(
    (remoteSnapshot) => {
      if (Array.isArray(remoteSnapshot.subscriptions)) {
        replaceAll(remoteSnapshot.subscriptions.map(normalizeSubscription));
      }

      const numericRemoteRate = Number(remoteSnapshot.usdRate);
      const hasValidRemoteRate =
        Boolean(remoteSnapshot.usdRate) && !isNaN(numericRemoteRate);
      if (hasValidRemoteRate) {
        setUsdRate(numericRemoteRate);
      }

      if (remoteSnapshot.monthlyBudget !== undefined) {
        updateBudget(remoteSnapshot.monthlyBudget);
      }
    },
    [replaceAll, setUsdRate, updateBudget]
  );

  const clearCashflowRef = useRef(() => {});
  const clearLedgerRef = useRef(() => {});
  const clearDebtsRef = useRef(() => {});
  const clearGoalsRef = useRef(() => {});
  const clearRulesRef = useRef(() => {});
  const clearInvestmentsRef = useRef(() => {});
  const clearCreditCardsRef = useRef(() => {});
  const clearCategoryBudgetsRef = useRef(() => {});
  const clearWave9Ref = useRef(() => {});

  const modals = useAppModals();
  const {
    setIsModalOpen,
    setEditingSub,
    setPresetService,
    setIsPrivacyOpen,
    setIsAuditModalOpen,
    setIsStatementImportOpen,
    setIsRulesModalOpen,
    isReportModalOpen,
    setIsReportModalOpen,
    setIsAiModalOpen,
    setCashflowModalState,
    setTransactionModalState,
    setInvestmentModalState,
    setInvestmentMovementModalState,
    setGoalModalState,
    setDebtModalState,
    setCounterpartyModalState,
    debtEntryModalState,
    setDebtEntryModalState,
    setCloudModalState,
    setCreditCardModalState,
    resetAllModals,
  } = modals;

  const handleClearLocalSessionState = useCallback(() => {
    clearAll();
    clearCustomCategories();
    clearMonthlyHistory();
    clearCashflowRef.current();
    clearLedgerRef.current();
    clearDebtsRef.current();
    clearGoalsRef.current();
    clearRulesRef.current();
    clearInvestmentsRef.current();
    clearCreditCardsRef.current();
    clearCategoryBudgetsRef.current();
    clearWave9Ref.current();
    setDismissedRecurrenceIds([]);
    removeStorageKey(STORAGE_KEYS.DISMISSED_RECURRENCES);
    resetRate();
    clearBudget();
    alerts.resetAlertPrefs();
    setActiveWorkspace('ALL');
    setActiveCategory('ALL');
    setSearchQuery('');
    setPlansViewMode('dashboard');
    resetAllModals();
    setHasDismissedWelcome(false);
    setIsFirstRunGuideDismissed(false);
    setIsNextStepsDismissed(false);
    setIsFirstRunWizardActive(false);
    removeStorageKey(STORAGE_KEYS.FIRST_RUN_GUIDE_DISMISSED);
    removeStorageKey(STORAGE_KEYS.NEXT_STEPS_CHECKLIST_DISMISSED);
  }, [
    clearAll,
    clearCustomCategories,
    clearMonthlyHistory,
    resetRate,
    clearBudget,
    alerts.resetAlertPrefs,
    resetAllModals,
  ]);

  const cloudAuth = useCloudAuthSync({
    subscriptions,
    usdRate,
    monthlyBudget,
    onApplyRemoteState: handleApplyRemoteState,
    onClearLocalSessionState: handleClearLocalSessionState,
  });

  const [activeWorkspace, setActiveWorkspace] = useState('ALL');
  const [activeCategory, setActiveCategory] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMobileTab, setActiveMobileTab] = useState('overview');
  const [isUsdPopoverOpen, setIsUsdPopoverOpen] = useState(false);
  const [plansViewMode, setPlansViewMode] = useState('dashboard');
  const [dismissedRecurrenceIds, setDismissedRecurrenceIds] = useState(() => {
    const stored = readStorageJSON(STORAGE_KEYS.DISMISSED_RECURRENCES, []);
    if (Array.isArray(stored)) return stored;
    return [];
  });
  const [hasDismissedWelcome, setHasDismissedWelcome] = useState(false);
  const [isFirstRunGuideDismissed, setIsFirstRunGuideDismissed] = useState(() =>
    Boolean(readStorageJSON(STORAGE_KEYS.FIRST_RUN_GUIDE_DISMISSED, false))
  );
  const [isNextStepsDismissed, setIsNextStepsDismissed] = useState(() =>
    Boolean(readStorageJSON(STORAGE_KEYS.NEXT_STEPS_CHECKLIST_DISMISSED, false))
  );
  const [isPwaBannerDismissed, setIsPwaBannerDismissed] = useState(() =>
    Boolean(readStorageJSON(STORAGE_KEYS.PWA_BANNER_DISMISSED, false))
  );
  const [isFirstRunWizardActive, setIsFirstRunWizardActive] = useState(false);
  const [emailRedirectStatus, setEmailRedirectStatus] = useState(() =>
    inspectAuthRedirectStatus()
  );

  useEffect(() => {
    if (!cloudAuth.pendingMfaChallenge) return;
    setCloudModalState({ isOpen: true, tab: 'cloud', authMode: 'login' });
  }, [cloudAuth.pendingMfaChallenge, setCloudModalState]);

  const { isPrivacyMode, togglePrivacyMode } = usePrivacyMode();
  const syncTelemetry = useSyncStatus();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('action') !== 'quick-expense') return;
    setPlansViewMode('ledger');
    setTransactionModalState({ isOpen: true, editingTransaction: null });
    params.delete('action');
    const nextSearch = params.toString();
    const nextUrl = resolveCleanedUrl(window.location.pathname, nextSearch);
    window.history.replaceState({}, '', nextUrl);
  }, []);

  const searchInputRef = useRef(null);
  const subsSectionRef = useRef(null);
  const chartSectionRef = useRef(null);
  const fileImportInputRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (keyEvent) => {
      const isQuickSearchShortcut =
        (keyEvent.metaKey || keyEvent.ctrlKey) &&
        keyEvent.key.toLowerCase() === 'k';
      if (!isQuickSearchShortcut) return;

      keyEvent.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const workspaceCounts = useMemo(
    () => ({
      ALL: subscriptions.length,
      Pessoal: subscriptions.filter(
        (subscription) => subscription.workspace === 'Pessoal'
      ).length,
      Trabalho: subscriptions.filter(
        (subscription) => subscription.workspace === 'Trabalho'
      ).length,
    }),
    [subscriptions]
  );

  const workspaceSubscriptions = useMemo(
    () => selectSubscriptionsByWorkspace(subscriptions, activeWorkspace),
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
        usdRate,
        categoryMetaMap
      ),
    [workspaceSubscriptions, metrics.monthlyTotal, usdRate, categoryMetaMap]
  );

  const cashflowProjection = useMemo(
    () => calculateAnnualCashflowProjection(workspaceSubscriptions, usdRate),
    [workspaceSubscriptions, usdRate]
  );

  const paymentBreakdown = useMemo(
    () => calculatePaymentMethodBreakdown(workspaceSubscriptions, usdRate),
    [workspaceSubscriptions, usdRate]
  );

  const topVillain = useMemo(
    () =>
      findTopBudgetVillain(workspaceSubscriptions, metrics.monthlyTotal, usdRate),
    [workspaceSubscriptions, metrics.monthlyTotal, usdRate]
  );

  const personalInflation = useMemo(
    () => calculatePersonalInflation(workspaceSubscriptions, usdRate),
    [workspaceSubscriptions, usdRate]
  );

  const pausedSavings = useMemo(
    () => calculatePausedSavings(workspaceSubscriptions, usdRate),
    [workspaceSubscriptions, usdRate]
  );

  const ledger = useLedger({
    session: cloudAuth.session,
    cloudConfig: cloudAuth.cloudConfig,
  });

  clearLedgerRef.current = ledger.clearLedgerState;

  const debtsState = useDebts({
    session: cloudAuth.session,
    cloudConfig: cloudAuth.cloudConfig,
  });

  clearDebtsRef.current = debtsState.clearDebtsState;

  const cashflow = useMonthlyCashflow({
    subscriptions: workspaceSubscriptions,
    transactions: ledger.transactions,
    debtInstallments: debtsState.debtInstallments,
    debts: debtsState.debts,
    usdRate,
    session: cloudAuth.session,
    cloudConfig: cloudAuth.cloudConfig,
  });

  clearCashflowRef.current = cashflow.clearCashflowState;

  const savingsGoals = useSavingsGoals({
    projectedSurplus: cashflow.surplusSummary.projectedSurplus,
    session: cloudAuth.session,
    cloudConfig: cloudAuth.cloudConfig,
  });

  clearGoalsRef.current = savingsGoals.clearGoalsState;

  const categorizationRules = useCategorizationRules({
    session: cloudAuth.session,
    cloudConfig: cloudAuth.cloudConfig,
  });

  clearRulesRef.current = categorizationRules.clearRulesState;

  const investmentsState = useInvestments({
    selectedMonth: cashflow.selectedMonth,
    session: cloudAuth.session,
    cloudConfig: cloudAuth.cloudConfig,
  });

  clearInvestmentsRef.current = investmentsState.clearInvestmentsState;

  const selectedMonthLedgerMetrics = useMemo(
    () =>
      calculateMonthlyLedgerMetrics(ledger.transactions, cashflow.selectedMonth),
    [ledger.transactions, cashflow.selectedMonth]
  );

  const wave9 = useWave9State({
    session: cloudAuth.session,
    cloudConfig: cloudAuth.cloudConfig,
    selectedMonth: cashflow.selectedMonth,
  });

  clearWave9Ref.current = wave9.resetWave9State;

  const aiAssistant = useAiAssistant({
    session: cloudAuth.session,
    cloudConfig: cloudAuth.cloudConfig,
  });

  const aiFinancialContext = useMemo(
    () =>
      buildCompactFinancialContext({
        selectedMonth: cashflow.selectedMonth,
        transactions: ledger.transactions,
        subscriptions: workspaceSubscriptions,
        payableBills: cashflow.payableBills,
        expectedIncomes: cashflow.expectedIncomes,
        debtInstallments: debtsState.debtInstallments,
        savingsGoals: savingsGoals.goals,
        investments: investmentsState.investments,
        usdRate,
      }),
    [
      cashflow.selectedMonth,
      cashflow.payableBills,
      cashflow.expectedIncomes,
      ledger.transactions,
      workspaceSubscriptions,
      debtsState.debtInstallments,
      savingsGoals.goals,
      investmentsState.investments,
      usdRate,
    ]
  );

  const consolidatedKpis = useMemo(
    () =>
      calculateConsolidatedKpis({
        surplusSummary: cashflow.surplusSummary,
        portfolioSummary: investmentsState.portfolioSummary,
        goalsSummary: savingsGoals.goalsSummary,
        counterpartyBalances: debtsState.counterpartyBalances,
        debts: debtsState.debts,
        debtInstallments: debtsState.debtInstallments,
        investments: investmentsState.investments,
        ledgerMetrics: selectedMonthLedgerMetrics,
        bankCashBalance: wave9.bankAccountsSummary.totalBalance,
        liquidBankCash: wave9.bankAccountsSummary.liquidEmergencyCash,
      }),
    [
      cashflow.surplusSummary,
      investmentsState.portfolioSummary,
      savingsGoals.goalsSummary,
      debtsState.counterpartyBalances,
      debtsState.debts,
      debtsState.debtInstallments,
      investmentsState.investments,
      selectedMonthLedgerMetrics,
      wave9.bankAccountsSummary.totalBalance,
      wave9.bankAccountsSummary.liquidEmergencyCash,
    ]
  );

  const consolidated12MonthCashflow = useMemo(
    () =>
      buildConsolidated12MonthCashflow({
        subscriptionProjection: cashflowProjection.months,
        payableBills: cashflow.payableBills,
        debtInstallments: debtsState.debtInstallments,
        debts: debtsState.debts,
      }),
    [
      cashflowProjection.months,
      cashflow.payableBills,
      debtsState.debtInstallments,
      debtsState.debts,
    ]
  );

  const ledger6MonthEvolution = useMemo(
    () =>
      buildLedger6MonthEvolution(ledger.transactions, cashflow.selectedMonth),
    [ledger.transactions, cashflow.selectedMonth]
  );

  const ledgerCategoryDistribution = useMemo(
    () =>
      buildLedgerCategoryDistribution(
        ledger.transactions,
        cashflow.selectedMonth
      ),
    [ledger.transactions, cashflow.selectedMonth]
  );

  const creditCardsState = useCreditCards({
    session: cloudAuth.session,
    cloudConfig: cloudAuth.cloudConfig,
    selectedMonth: cashflow.selectedMonth,
    transactions: ledger.transactions,
    subscriptions: workspaceSubscriptions,
    cardInstallments: wave9.cardInstallments,
    usdRate,
  });

  clearCreditCardsRef.current = creditCardsState.resetAllCreditCards;

  const monthComparison = useMemo(
    () =>
      calculateMonthOverMonthComparison({
        transactions: ledger.transactions,
        selectedMonth: cashflow.selectedMonth,
      }),
    [ledger.transactions, cashflow.selectedMonth]
  );

  const reconciliationMatches = useMemo(
    () =>
      findReconciliationMatches({
        transactions: ledger.transactions,
        payableBills: cashflow.payableBills,
        debts: debtsState.debts,
        debtInstallments: debtsState.debtInstallments,
        selectedMonth: cashflow.selectedMonth,
      }),
    [
      ledger.transactions,
      cashflow.payableBills,
      debtsState.debts,
      debtsState.debtInstallments,
      cashflow.selectedMonth,
    ]
  );

  const handleReconcileMatch = useCallback(
    (match) => {
      if (match.targetKind === 'bill') {
        cashflow.toggleBillPaid(match.bill, match.transaction.id);
        showToast(`Conta "${match.targetLabel}" conciliada e marcada como paga!`);
        return;
      }
      if (match.targetKind === 'installment') {
        debtsState.toggleInstallmentPaid(
          match.installment,
          match.transaction.id,
          match.transaction.occurredDate
        );
        showToast(`Parcela "${match.targetLabel}" conciliada e quitada!`);
      }
    },
    [cashflow, debtsState, showToast]
  );

  const categoryBudgetsState = useCategoryBudgets({
    session: cloudAuth.session,
    cloudConfig: cloudAuth.cloudConfig,
    selectedMonth: cashflow.selectedMonth,
    transactions: ledger.transactions,
    payableBills: cashflow.payableBills,
  });

  clearCategoryBudgetsRef.current = categoryBudgetsState.resetAllCategoryBudgets;

  const handleRetryPendingSync = useCallback(async () => {
    const result = await syncTelemetry.retryAll();
    if (result.remaining === 0) {
      showToast('Todas as alterações pendentes foram sincronizadas!');
      return;
    }
    showToast(`${result.remaining} alteração(ões) ainda pendente(s) de rede.`);
  }, [syncTelemetry, showToast]);

  const recurringSuggestions = useMemo(
    () =>
      detectRecurringSuggestions({
        transactions: ledger.transactions,
        payableBills: cashflow.payableBills,
        expectedIncomes: cashflow.expectedIncomes,
        dismissedIds: dismissedRecurrenceIds,
        selectedMonth: cashflow.selectedMonth,
      }),
    [
      ledger.transactions,
      cashflow.payableBills,
      cashflow.expectedIncomes,
      dismissedRecurrenceIds,
      cashflow.selectedMonth,
    ]
  );

  const statementIntelligence = useMemo(
    () =>
      analyzeStatementIntelligence({
        transactions: ledger.transactions,
        subscriptions,
        dismissedIds: dismissedRecurrenceIds,
        selectedMonth: cashflow.selectedMonth,
      }),
    [
      ledger.transactions,
      subscriptions,
      dismissedRecurrenceIds,
      cashflow.selectedMonth,
    ]
  );

  const monthlyReportSnapshot = useMemo(() => {
    if (!isReportModalOpen) return null;
    const ledgerMetrics = calculateMonthlyLedgerMetrics(
      ledger.transactions,
      cashflow.selectedMonth
    );
    const plannedVsActual = calculatePlannedVsActualByCategory({
      transactions: ledger.transactions,
      payableBills: cashflow.payableBills,
      subscriptions: workspaceSubscriptions,
      targetMonth: cashflow.selectedMonth,
      usdRate,
    });
    return buildMonthlyReportSnapshot({
      selectedMonth: cashflow.selectedMonth,
      surplusSummary: cashflow.surplusSummary,
      plannedVsActual,
      counterpartyBalances: debtsState.counterpartyBalances,
      goalsSummary: savingsGoals.goalsSummary,
      portfolioSummary: investmentsState.portfolioSummary,
      ledgerMetrics,
    });
  }, [
    isReportModalOpen,
    ledger.transactions,
    cashflow.selectedMonth,
    cashflow.payableBills,
    cashflow.surplusSummary,
    workspaceSubscriptions,
    usdRate,
    debtsState.counterpartyBalances,
    savingsGoals.goalsSummary,
    investmentsState.portfolioSummary,
  ]);

  const filteredSubscriptions = useMemo(
    () =>
      filterAndSortSubscriptions(workspaceSubscriptions, {
        category: activeCategory,
        query: searchQuery,
      }),
    [workspaceSubscriptions, activeCategory, searchQuery]
  );

  const handleOpenAddModal = () => {
    setEditingSub(null);
    setPresetService(null);
    setIsModalOpen(true);
  };

  const handleOpenQuickAddService = (servicePreset) => {
    setEditingSub(null);
    setPresetService(servicePreset);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (subscription) => {
    setEditingSub(subscription);
    setPresetService(null);
    setIsModalOpen(true);
  };

  const handleSave = (subscriptionDraft, existingId) => {
    const saved = saveSubscription(subscriptionDraft, existingId);
    setIsModalOpen(false);
    setEditingSub(null);
    setPresetService(null);
    showToast(resolveSavedToastMessage(saved.name, existingId));
  };

  const handleAddCategory = (categoryName, categoryColor) => {
    const created = addCategory(categoryName, categoryColor);
    if (created) {
      showToast(`Categoria "${created.label}" criada.`);
    }
    return created;
  };

  const handleUpdateSubscriptionStatus = (subscriptionId, nextStatus) => {
    updateSubscriptionStatus(subscriptionId, nextStatus);
    showToast(resolveStatusToastMessage(nextStatus));
  };

  const handleOpenAddIncome = () => {
    setCashflowModalState({ isOpen: true, mode: 'income', editingItem: null });
  };

  const handleOpenEditIncome = (income) => {
    setCashflowModalState({ isOpen: true, mode: 'income', editingItem: income });
  };

  const handleOpenAddBill = () => {
    setCashflowModalState({ isOpen: true, mode: 'bill', editingItem: null });
  };

  const handleOpenEditBill = (bill) => {
    setCashflowModalState({ isOpen: true, mode: 'bill', editingItem: bill });
  };

  const handleSaveIncome = (incomeDraft, existingId) => {
    const saved = cashflow.saveIncome(incomeDraft, existingId);
    setCashflowModalState({ isOpen: false, mode: 'income', editingItem: null });
    showToast(resolveSavedToastMessage(saved.description, existingId));
  };

  const handleDeleteIncome = (income) => {
    cashflow.deleteIncome(income.id);
    showToast(`Receita "${income.description}" removida.`);
  };

  const handleToggleIncomeReceived = (income) => {
    const nextStatus = cashflow.toggleIncomeReceived(income);
    ledger.syncSettledIncomeTransaction(income, nextStatus);
    showToast(resolveIncomeToggleToast(income.description, nextStatus));
  };

  const handleSaveBill = (billDraft, existingId) => {
    const saved = cashflow.saveBill(billDraft, existingId);
    setCashflowModalState({ isOpen: false, mode: 'bill', editingItem: null });
    showToast(resolveSavedToastMessage(saved.name, existingId));
  };

  const handleDeleteBill = (bill) => {
    cashflow.deleteBill(bill.id);
    showToast(`Conta "${bill.name}" removida.`);
  };

  const handleToggleBillPaid = (bill) => {
    const nextStatus = cashflow.toggleBillPaid(bill);
    ledger.syncSettledBillTransaction(bill, nextStatus);
    showToast(resolveBillToggleToast(bill.name, nextStatus));
  };

  const handleOpenAddTransaction = () => {
    setTransactionModalState({ isOpen: true, editingTransaction: null });
  };

  const handleOpenEditTransaction = (transaction) => {
    setTransactionModalState({ isOpen: true, editingTransaction: transaction });
  };

  const handleSaveTransaction = (draft, existingId) => {
    const saved = ledger.saveTransaction(draft, existingId);
    setTransactionModalState({ isOpen: false, editingTransaction: null });
    showToast(resolveSavedToastMessage(saved.description, existingId));
  };

  const handleDeleteTransaction = (transaction) => {
    ledger.deleteTransaction(transaction.id);
    showToast(`Transação "${transaction.description}" removida.`);
  };

  const handleOpenAddDebt = (defaultCounterpartyId = '') => {
    setDebtModalState({ isOpen: true, defaultCounterpartyId });
  };

  const handleSaveDebt = (draft) => {
    const result = debtsState.createDebt(draft);
    setDebtModalState({ isOpen: false, defaultCounterpartyId: '' });
    if (result.installments.length > 0) {
      showToast(
        `Dívida "${result.debt.title}" criada (${result.installments.length}x).`
      );
      return;
    }
    showToast(`Dívida "${result.debt.title}" registrada.`);
  };

  const handleDeleteDebt = (debt) => {
    debtsState.deleteDebt(debt.id);
    showToast(`Dívida "${debt.title}" removida.`);
  };

  const handleOpenAddCounterparty = () => {
    setCounterpartyModalState({ isOpen: true, editingCounterparty: null });
  };

  const handleOpenEditCounterparty = (counterparty) => {
    setCounterpartyModalState({
      isOpen: true,
      editingCounterparty: counterparty,
    });
  };

  const handleSaveCounterparty = (draft, existingId) => {
    const saved = debtsState.saveCounterparty(draft, existingId);
    setCounterpartyModalState({ isOpen: false, editingCounterparty: null });
    showToast(resolveSavedToastMessage(saved.name, existingId));
    return saved;
  };

  const handleDeleteCounterparty = (counterparty) => {
    debtsState.deleteCounterparty(counterparty.id);
    showToast(`Pessoa "${counterparty.name}" removida.`);
  };

  const handleToggleInstallmentPaid = (installment, debt, counterparty) => {
    const nextStatus = resolveNextInstallmentTargetStatus(installment.status);
    const paidDate = new Date().toISOString().slice(0, 10);
    const linkedTxId = ledger.syncSettledInstallmentTransaction(
      installment,
      debt,
      counterparty,
      nextStatus,
      paidDate
    );
    debtsState.toggleInstallmentPaid(installment, linkedTxId, paidDate);
    showToast(resolveInstallmentToggleToast(installment, debt, nextStatus));
  };

  const handleOpenDebtEntryModal = (debt, initialEntryType = 'payment') => {
    setDebtEntryModalState({
      isOpen: true,
      debt,
      initialEntryType,
    });
  };

  const handleSaveDebtEntry = (draft) => {
    const targetDebt = debtEntryModalState.debt;
    const counterparty = debtsState.counterparties.find(
      (person) => person.id === targetDebt?.counterpartyId
    );
    const createdEntry = debtsState.addInformalEntry(draft);
    if (createdEntry.entryType === 'payment' && targetDebt) {
      ledger.syncInformalDebtPaymentTransaction(
        createdEntry,
        targetDebt,
        counterparty,
        'add'
      );
    }
    setDebtEntryModalState({
      isOpen: false,
      debt: null,
      initialEntryType: 'payment',
    });
    showToast(resolveDebtEntrySavedToast(createdEntry.entryType));
  };

  const handleDeleteInformalEntry = (entry, debt, counterparty) => {
    debtsState.deleteInformalEntry(entry.id);
    if (entry.entryType === 'payment') {
      ledger.syncInformalDebtPaymentTransaction(entry, debt, counterparty, 'delete');
    }
    showToast('Lançamento removido.');
  };

  const handleImportSpreadsheetTransactions = (drafts) => {
    const importedCount = ledger.importTransactionsBatch(drafts);
    setIsStatementImportOpen(false);
    if (importedCount > 0) {
      const targetMonth = resolveImportedTargetMonth(drafts, cashflow.selectedMonth);
      if (targetMonth && targetMonth !== cashflow.selectedMonth) {
        cashflow.setSelectedMonth(targetMonth);
      }
      showToast(`${importedCount} transação(ões) importada(s) para o Extrato!`);
      return;
    }
    showToast('Nenhuma nova transação para importar (todas já existiam).');
  };

  const handleAcceptRecurringSuggestion = (suggestion) => {
    if (suggestion.type === 'income') {
      cashflow.saveIncome({
        description: suggestion.description,
        amount: suggestion.suggestedAmount,
        expectedDate: suggestion.dueDate,
        fundingSource: resolveRecurringFundingSource(suggestion.suggestedCategory),
        isRecurring: true,
        status: 'pending',
      });
      showToast(`Receita recorrente "${suggestion.description}" criada!`);
      return;
    }

    cashflow.saveBill({
      name: suggestion.description,
      amount: suggestion.suggestedAmount,
      dueDate: suggestion.dueDate,
      category: suggestion.suggestedCategory,
      cardMeta: suggestion.suggestedAccountName,
      isRecurring: true,
      status: 'pending',
    });
    showToast(`Conta fixa "${suggestion.description}" criada!`);
  };

  const handleDismissRecurringSuggestion = (suggestion) => {
    if (!suggestion?.id) return;
    if (dismissedRecurrenceIds.includes(suggestion.id)) return;
    const nextIds = [...dismissedRecurrenceIds, suggestion.id];
    setDismissedRecurrenceIds(nextIds);
    writeStorageJSON(STORAGE_KEYS.DISMISSED_RECURRENCES, nextIds);
    showToast('Sugestão recusada.', 'info');
  };

  const handleAcceptDetectedSubscription = (detected) => {
    saveSubscription({
      name: detected.name,
      price: detected.amount,
      currency: 'BRL',
      cycle: 'monthly',
      category: detected.category,
      workspace: 'Pessoal',
      status: 'active',
      cardMeta: detected.accountName || DEFAULT_PAYMENT_METHOD,
      dueDate: detected.dueDate,
      manageUrl: detected.manageUrl || '',
      notes: 'Reconhecida automaticamente no Extrato',
    });
    showToast(`Assinatura "${detected.name}" adicionada!`);
  };

  const handleStandardizeLedgerNames = (renameSuggestions) => {
    const updatedCount = ledger.standardizeTransactionsBatch(renameSuggestions);
    if (updatedCount > 0) {
      showToast(`${updatedCount} lançamento(s) padronizado(s) no Extrato!`);
    }
  };

  const handleOpenAddGoal = () => {
    setGoalModalState({ isOpen: true, editingGoal: null });
  };

  const handleOpenEditGoal = (goal) => {
    setGoalModalState({ isOpen: true, editingGoal: goal });
  };

  const handleSaveGoal = (draft, existingId) => {
    const saved = savingsGoals.saveGoal(draft, existingId);
    setGoalModalState({ isOpen: false, editingGoal: null });
    showToast(resolveSavedToastMessage(saved.name, existingId));
  };

  const handleDeleteGoal = (goal) => {
    savingsGoals.deleteGoal(goal.id);
    showToast(`Meta "${goal.name}" removida.`);
  };

  const handleQuickContributeGoal = (goal, amount) => {
    savingsGoals.addContribution(goal.id, amount);
    showToast(
      `Aporte de ${formatCurrency(amount)} registrado em "${goal.name}"!`
    );
  };

  const handleRepeatPreviousRecurring = () => {
    const clonedCount = cashflow.repeatRecurringFromPreviousMonth();
    if (clonedCount > 0) {
      showToast(`${clonedCount} item(ns) recorrente(s) copiado(s) para o mês.`);
    }
  };

  const resolveInitialViewForFlow = (flowId) => {
    if (flowId === 'import') return 'ledger';
    if (flowId === 'cashflow') return 'cashflow';
    if (flowId === 'cards') return 'cards';
    if (flowId === 'wealth') return 'goals';
    return 'dashboard';
  };

  const handleCreateAccountWithFlow = (flowId) => {
    setPlansViewMode(resolveInitialViewForFlow(flowId));
    setHasDismissedWelcome(true);
    setCloudModalState({ isOpen: true, tab: 'cloud', authMode: 'signup' });
  };

  const handleTryGuestWithFlow = (flowId) => {
    setPlansViewMode(resolveInitialViewForFlow(flowId));
    setHasDismissedWelcome(true);
    if (flowId === 'import') {
      setIsStatementImportOpen(true);
    }
  };

  const handleMarkAsPaid = (subscription) => {
    const nextDueDate = markAsPaid(subscription);
    showToast(
      `"${subscription.name}" paga! Próxima cobrança: ${formatShortDate(nextDueDate)}.`
    );
  };

  const handleDelete = (subscription) => {
    deleteSubscription(subscription.id);
    showToast(`"${subscription.name}" removida.`, {
      durationMs: 5500,
      actionLabel: 'Desfazer',
      onAction: () => {
        restoreSubscription(subscription);
        showToast(`"${subscription.name}" restaurada!`);
      },
    });
  };

  const handleUpdateBudget = (nextBudget) => {
    const savedBudget = updateBudget(nextBudget);
    showToast(resolveBudgetSavedToastMessage(savedBudget));
  };

  const handleFetchLiveUsdRate = async () => {
    try {
      const liveRate = await refreshOnline();
      showToast(`Cotação atualizada: US$ 1 = R$ ${formatRateBR(liveRate)}`);
    } catch {
      showToast('Não foi possível buscar a cotação online. Edite manualmente.');
    }
  };

  const handleUpdateUsdRate = (nextRate) => {
    setUsdRate(nextRate);
    showToast(`Cotação definida: US$ 1 = R$ ${formatRateBR(nextRate)}`);
  };

  const handleInstallPwa = async () => {
    const wasAccepted = await promptInstall();
    if (wasAccepted) {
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

  const handleImportJsonFile = async (changeEvent) => {
    const selectedFile = changeEvent.target.files?.[0];
    if (!selectedFile) return;

    try {
      const importedPayload = await parseBackupJsonFile(selectedFile);
      replaceAll(importedPayload.subscriptions);
      if (importedPayload.usdRate) setUsdRate(importedPayload.usdRate);
      if (importedPayload.monthlyBudget !== undefined) {
        updateBudget(importedPayload.monthlyBudget);
      }
      setActiveWorkspace('ALL');
      setActiveCategory('ALL');
      showToast(
        `${importedPayload.subscriptions.length} assinatura(s) importada(s) com sucesso!`
      );
    } catch (importError) {
      showToast(importError.message || 'Erro ao importar backup JSON.');
    } finally {
      changeEvent.target.value = '';
    }
  };

  const handleMobileNav = (targetTab) => {
    setActiveMobileTab(targetTab);
    if (targetTab === 'overview') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (targetTab === 'plans') {
      setPlansViewMode('dashboard');
      subsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (targetTab === 'analytics') {
      setPlansViewMode('dashboard');
      subsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (targetTab === 'cloud') {
      setCloudModalState({ isOpen: true, tab: 'cloud' });
    }
  };

  const hasVisibleSubscriptions = filteredSubscriptions.length > 0;
  const hasAnyFinancialItems = hasAnyFinancialData({
    subscriptionsCount: subscriptions.length,
    incomesCount: cashflow.expectedIncomes.length,
    billsCount: cashflow.payableBills.length,
    transactionsCount: ledger.transactions.length,
    debtsCount: debtsState.debts.length,
    counterpartiesCount: debtsState.counterparties.length,
    goalsCount: savingsGoals.goals.length,
    investmentsCount: investmentsState.investments.length,
    creditCardsCount: creditCardsState.cards.length,
    bankAccountsCount: wave9.bankAccounts.length,
  });
  const hasActiveAlerts =
    alerts.alertSummary.count > 0 || alerts.alertPrefs.browserEnabled;
  const showWelcomeHero =
    !cloudAuth.session &&
    !hasAnyFinancialItems &&
    !hasDismissedWelcome;
  const showFirstRunGuide =
    !showWelcomeHero &&
    shouldShowFirstRunGuide({
      isAuthenticated: Boolean(cloudAuth.session),
      hasAnyData: hasAnyFinancialItems,
      isGuideDismissed: isFirstRunGuideDismissed,
      isWizardActive: isFirstRunWizardActive,
    });
  const nextStepsChecklist = useMemo(
    () =>
      buildNextStepsChecklist({
        hasIncome: cashflow.expectedIncomes.length > 0,
        hasCommitment:
          cashflow.payableBills.length > 0 || subscriptions.length > 0,
        hasStatementOrTransaction: ledger.transactions.length > 0,
      }),
    [
      cashflow.expectedIncomes.length,
      cashflow.payableBills.length,
      subscriptions.length,
      ledger.transactions.length,
    ]
  );

  const handleSkipFirstRunGuide = () => {
    setIsFirstRunWizardActive(false);
    setIsFirstRunGuideDismissed(true);
    writeStorageJSON(STORAGE_KEYS.FIRST_RUN_GUIDE_DISMISSED, true);
  };

  const handleDismissNextSteps = () => {
    setIsNextStepsDismissed(true);
    writeStorageJSON(STORAGE_KEYS.NEXT_STEPS_CHECKLIST_DISMISSED, true);
  };

  const handleDismissPwaBanner = () => {
    setIsPwaBannerDismissed(true);
    writeStorageJSON(STORAGE_KEYS.PWA_BANNER_DISMISSED, true);
  };

  const handleSelectNextStep = (stepId) => {
    if (stepId === 'income') {
      handleOpenAddIncome();
      return;
    }
    if (stepId === 'commitment') {
      handleOpenAddBill();
      return;
    }
    if (stepId === 'statement') {
      setIsStatementImportOpen(true);
    }
  };

  return (
    <div className="bg-neutral-950 text-neutral-200 min-h-screen flex flex-col antialiased selection:bg-neutral-700 selection:text-white">
      <input
        ref={fileImportInputRef}
        type="file"
        accept=".json,application/json"
        aria-label="Selecionar arquivo JSON de backup"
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
        onOpenAddModal={handleOpenAddModal}
        canInstallPwa={canInstallPwa}
        onInstallPwa={handleInstallPwa}
        cloudSession={cloudAuth.session}
        syncStatus={cloudAuth.syncStatus}
        pendingSyncCount={syncTelemetry.pendingCount}
        onRetryPendingSync={handleRetryPendingSync}
        isPrivacyMode={isPrivacyMode}
        onTogglePrivacyMode={togglePrivacyMode}
        hasActiveAlerts={hasActiveAlerts}
        onOpenCloudModal={(tab) => setCloudModalState({ isOpen: true, tab })}
        onOpenAiModal={() => setIsAiModalOpen(true)}
      />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-36 sm:pb-24 lg:pb-12">
        {showWelcomeHero && (
          <WelcomeHeroChecklist
            onCreateAccountWithFlow={handleCreateAccountWithFlow}
            onTryGuestWithFlow={handleTryGuestWithFlow}
            onOpenLogin={() =>
              setCloudModalState({ isOpen: true, tab: 'cloud', authMode: 'login' })
            }
            onSkipToDashboard={() => setHasDismissedWelcome(true)}
          />
        )}

        {showFirstRunGuide && (
          <FirstRunGuideScreen
            userSession={cloudAuth.session}
            onWizardStart={() => setIsFirstRunWizardActive(true)}
            onQuickSaveIncome={handleSaveIncome}
            onQuickSaveBill={handleSaveBill}
            onQuickSaveSubscription={handleSave}
            onQuickSaveGoal={handleSaveGoal}
            onFinishWizard={() => {
              setIsFirstRunWizardActive(false);
              setPlansViewMode('dashboard');
            }}
            onSkipGuide={handleSkipFirstRunGuide}
          />
        )}

        {!showWelcomeHero && !showFirstRunGuide && !cloudAuth.session && (
          <GuestModeBanner
            onOpenAccountModal={() =>
              setCloudModalState({ isOpen: true, tab: 'cloud', authMode: 'signup' })
            }
          />
        )}

        {!showWelcomeHero &&
          !showFirstRunGuide &&
          !isPwaBannerDismissed &&
          (canInstallPwa || isIosInstallable) && (
            <InstallAppBanner
              canInstall={canInstallPwa}
              isIosInstallable={isIosInstallable}
              onInstall={handleInstallPwa}
              onDismiss={handleDismissPwaBanner}
            />
          )}

        {!showWelcomeHero && !showFirstRunGuide && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <aside
            aria-label="Resumo financeiro e distribuição"
            className="order-2 lg:order-1 lg:col-span-4 space-y-5 sm:space-y-6"
          >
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

            <Suspense
              fallback={
                <div className="h-52 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
              }
            >
              <CategoryDistributionCard
                breakdown={categoryBreakdown}
                monthlyTotal={metrics.monthlyTotal}
                ledgerDistribution={ledgerCategoryDistribution}
                sectionRef={chartSectionRef}
              />
            </Suspense>

            <div className="p-3.5 rounded-xl border border-white/[0.05] bg-neutral-950 flex items-center gap-3 text-xs text-neutral-400">
              <div className="w-8 h-8 rounded-lg bg-neutral-900 border border-white/5 flex items-center justify-center text-neutral-300 shrink-0">
                <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              </div>
              <div>
                <p className="text-neutral-300 font-medium text-[11px]">
                  Privacidade &amp; LGPD
                </p>
                <p className="text-[10px] text-neutral-500">
                  Sem rastreadores.{' '}
                  <button
                    type="button"
                    onClick={() => setIsPrivacyOpen(true)}
                    className="text-emerald-400 hover:text-emerald-300 underline"
                  >
                    Ler Política de Privacidade
                  </button>
                </p>
              </div>
            </div>
          </aside>

          <section
            ref={subsSectionRef}
            aria-labelledby="subscriptions-list-heading"
            className="order-1 lg:order-2 lg:col-span-8 space-y-4"
          >
            <h2 id="subscriptions-list-heading" className="sr-only">
              Projeção anual e gerenciamento de assinaturas
            </h2>

            {!isNextStepsDismissed && !nextStepsChecklist.isAllDone && (
              <NextStepsChecklistBar
                checklist={nextStepsChecklist}
                onSelectStep={handleSelectNextStep}
                onDismiss={handleDismissNextSteps}
              />
            )}

            <ProjectedSurplusCard
              selectedMonth={cashflow.selectedMonth}
              surplusSummary={cashflow.surplusSummary}
              goalsPlannedContribution={savingsGoals.goalsSummary.totalMonthlyPlanned}
              onStepMonth={cashflow.stepMonth}
              onOpenAddIncome={handleOpenAddIncome}
              onOpenAddBill={handleOpenAddBill}
              onOpenCashflowTab={() => setPlansViewMode('cashflow')}
            />

            {/* Sticky View Mode Navigation */}
            <MainNavigationTabs
              plansViewMode={plansViewMode}
              onSelectView={setPlansViewMode}
              hasAnyFinancialItems={hasAnyFinancialItems}
            />

            {plansViewMode === 'dashboard' && (
              <DashboardTabView
                consolidatedKpis={consolidatedKpis}
                ledger6MonthEvolution={ledger6MonthEvolution}
                categoryBudgetsState={categoryBudgetsState}
                selectedMonth={cashflow.selectedMonth}
                bankAccounts={wave9.bankAccounts}
                bankAccountsSummary={wave9.bankAccountsSummary}
                investments={investmentsState.investments}
                transactions={ledger.transactions}
                payableBills={cashflow.payableBills}
                monthlySubscriptionsBrl={metrics.monthlyTotal}
                monthComparison={monthComparison}
                cashflowProjection={cashflowProjection}
                consolidated12MonthCashflow={consolidated12MonthCashflow}
                monthlyBudget={monthlyBudget}
                subscriptionsCount={subscriptions.length}
                topVillain={topVillain}
                paymentBreakdown={paymentBreakdown}
                personalInflation={personalInflation}
                pausedSavings={pausedSavings}
                monthlyHistory={monthlyHistory}
                onSaveBankAccount={wave9.saveBankAccount}
                onDeleteBankAccount={wave9.deleteBankAccount}
                onShowToast={showToast}
              />
            )}

            {plansViewMode === 'cards' && (
              <Suspense
                fallback={
                  <div className="h-72 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
                }
              >
                <CreditCardsPanel
                  cards={creditCardsState.cards}
                  overview={creditCardsState.overview}
                  selectedMonth={cashflow.selectedMonth}
                  onAddCard={() =>
                    setCreditCardModalState({ isOpen: true, editingCard: null })
                  }
                  onEditCard={(card) =>
                    setCreditCardModalState({ isOpen: true, editingCard: card })
                  }
                  onDeleteCard={(cardId) => {
                    creditCardsState.deleteCard(cardId);
                    showToast('Cartão removido.');
                  }}
                  onAddCardInstallment={(draft) => {
                    wave9.addCardInstallment(draft);
                    showToast('Compra parcelada adicionada ao cartão!');
                  }}
                  onDeleteCardInstallment={(id) => {
                    wave9.deleteCardInstallment(id);
                    showToast('Parcelamento removido.');
                  }}
                />
              </Suspense>
            )}

            {plansViewMode === 'cashflow' && (
              <div className="space-y-4">
                <Suspense
                  fallback={
                    <div className="h-64 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
                  }
                >
                  <MonthlyCashflowPanel
                    monthIncomes={cashflow.monthIncomes}
                    monthBills={cashflow.monthBills}
                    previousMonthRecurringCount={cashflow.previousMonthRecurringCount}
                    onAddIncome={handleOpenAddIncome}
                    onEditIncome={handleOpenEditIncome}
                    onDeleteIncome={handleDeleteIncome}
                    onToggleIncomeReceived={handleToggleIncomeReceived}
                    onAddBill={handleOpenAddBill}
                    onEditBill={handleOpenEditBill}
                    onDeleteBill={handleDeleteBill}
                    onToggleBillPaid={handleToggleBillPaid}
                    onRepeatPreviousRecurring={handleRepeatPreviousRecurring}
                  />
                </Suspense>

                <Suspense fallback={null}>
                  <SharedExpensesCard
                    settlement={wave9.sharedSettlement}
                    selectedMonth={cashflow.selectedMonth}
                    onAddSharedExpense={(draft) => {
                      wave9.addSharedExpense(draft);
                      showToast('Despesa compartilhada registrada!');
                    }}
                    onToggleSettled={(item) => {
                      wave9.toggleSharedExpenseSettled(item);
                      showToast('Status de acerto atualizado!');
                    }}
                    onDeleteSharedExpense={(id) => {
                      wave9.deleteSharedExpense(id);
                      showToast('Despesa compartilhada removida.');
                    }}
                  />
                </Suspense>
              </div>
            )}

            {plansViewMode === 'ledger' && (
              <div className="space-y-4">
                <Suspense fallback={null}>
                  <QuickTextEntryBar
                    onSubmitTransaction={(draft) => {
                      ledger.saveTransaction(draft);
                      showToast(`"${draft.description}" lançado no extrato!`);
                    }}
                  />
                </Suspense>

                <Suspense fallback={null}>
                  <ReconciliationCard
                    matches={reconciliationMatches}
                    onReconcileMatch={handleReconcileMatch}
                  />
                </Suspense>

                <Suspense
                  fallback={
                    <div className="h-64 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
                  }
                >
                  <LedgerPanel
                    selectedMonth={cashflow.selectedMonth}
                    transactions={ledger.transactions}
                    subscriptions={workspaceSubscriptions}
                    payableBills={cashflow.payableBills}
                    usdRate={usdRate}
                    categorizationRulesCount={categorizationRules.rules.length}
                    recurringSuggestions={recurringSuggestions}
                    detectedSubscriptions={statementIntelligence.detectedSubscriptions}
                    renameSuggestions={statementIntelligence.renameSuggestions}
                    onStepMonth={cashflow.stepMonth}
                    onSelectMonth={cashflow.setSelectedMonth}
                    onOpenRulesModal={() => setIsRulesModalOpen(true)}
                    onOpenReportModal={() => setIsReportModalOpen(true)}
                    onAcceptRecurringSuggestion={handleAcceptRecurringSuggestion}
                    onDismissRecurringSuggestion={handleDismissRecurringSuggestion}
                    onAcceptDetectedSubscription={handleAcceptDetectedSubscription}
                    onDismissDetectedSubscription={handleDismissRecurringSuggestion}
                    onStandardizeNames={handleStandardizeLedgerNames}
                    onAddTransaction={handleOpenAddTransaction}
                    onOpenImportModal={() => setIsStatementImportOpen(true)}
                    onEditTransaction={handleOpenEditTransaction}
                    onDeleteTransaction={handleDeleteTransaction}
                  />
                </Suspense>
              </div>
            )}

            {plansViewMode === 'debts' && (
              <Suspense
                fallback={
                  <div className="h-64 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
                }
              >
                <DebtsPanel
                  selectedMonth={cashflow.selectedMonth}
                  counterparties={debtsState.counterparties}
                  debts={debtsState.debts}
                  debtInstallments={debtsState.debtInstallments}
                  debtEntries={debtsState.debtEntries}
                  counterpartyBalances={debtsState.counterpartyBalances}
                  onOpenAddDebt={handleOpenAddDebt}
                  onOpenAddCounterparty={handleOpenAddCounterparty}
                  onOpenEditCounterparty={handleOpenEditCounterparty}
                  onDeleteCounterparty={handleDeleteCounterparty}
                  onDeleteDebt={handleDeleteDebt}
                  onToggleInstallmentPaid={handleToggleInstallmentPaid}
                  onOpenDebtEntryModal={handleOpenDebtEntryModal}
                  onDeleteInformalEntry={handleDeleteInformalEntry}
                />
              </Suspense>
            )}

            {plansViewMode === 'goals' && (
              <Suspense
                fallback={
                  <div className="h-64 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
                }
              >
                <GoalsPanel
                  goalsSummary={savingsGoals.goalsSummary}
                  projectedSurplus={cashflow.surplusSummary.projectedSurplus}
                  onOpenAddGoal={handleOpenAddGoal}
                  onOpenEditGoal={handleOpenEditGoal}
                  onDeleteGoal={handleDeleteGoal}
                  onQuickContribute={handleQuickContributeGoal}
                />
              </Suspense>
            )}

            {plansViewMode === 'investments' && (
              <Suspense
                fallback={
                  <div className="h-64 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
                }
              >
                <InvestmentsPanel
                  investments={investmentsState.investments}
                  portfolioSummary={investmentsState.portfolioSummary}
                  rebalancing={investmentsState.rebalancing}
                  allocationTargets={investmentsState.allocationTargets}
                  isRefreshingQuotes={investmentsState.isRefreshingQuotes}
                  onAddInvestment={() =>
                    setInvestmentModalState({
                      isOpen: true,
                      editingInvestment: null,
                    })
                  }
                  onEditInvestment={(asset) =>
                    setInvestmentModalState({
                      isOpen: true,
                      editingInvestment: asset,
                    })
                  }
                  onDeleteInvestment={(asset) => {
                    investmentsState.deleteInvestment(asset.id);
                    showToast(`Ativo "${asset.name}" removido.`, 'info');
                  }}
                  onOpenMovementModal={(asset) =>
                    setInvestmentMovementModalState({
                      isOpen: true,
                      investment: asset,
                    })
                  }
                  onRefreshQuotes={async () => {
                    const updatedCount =
                      await investmentsState.refreshMarketQuotes();
                    if (updatedCount > 0) {
                      showToast(
                        `${updatedCount} cotação(ões) atualizada(s) com sucesso!`
                      );
                      return;
                    }
                    showToast(
                      'Nenhuma cotação alterada (verifique ticker e quantidade).',
                      'info'
                    );
                  }}
                  onUpdateAllocationTargets={(nextTargets) => {
                    investmentsState.updateAllocationTargets(nextTargets);
                    showToast('Metas de alocação salvas!');
                  }}
                />
              </Suspense>
            )}

            {plansViewMode === 'calendar' && hasAnyFinancialItems && (
              <Suspense
                fallback={
                  <div className="h-72 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
                }
              >
                <BillingCalendarCard
                  selectedMonth={cashflow.selectedMonth}
                  onStepMonth={cashflow.stepMonth}
                  subscriptions={workspaceSubscriptions}
                  payableBills={cashflow.payableBills}
                  expectedIncomes={cashflow.expectedIncomes}
                  usdRate={usdRate}
                  onMarkAsPaid={handleMarkAsPaid}
                  onEditSubscription={handleOpenEditModal}
                  onToggleBillPaid={handleToggleBillPaid}
                  onEditBill={handleOpenEditBill}
                  onToggleIncomeReceived={handleToggleIncomeReceived}
                  onEditIncome={handleOpenEditIncome}
                />
              </Suspense>
            )}

            {plansViewMode === 'list' && (
              <SubscriptionsTabView
                subscriptions={subscriptions}
                filteredSubscriptions={filteredSubscriptions}
                searchInputRef={searchInputRef}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                activeCategory={activeCategory}
                onCategoryChange={setActiveCategory}
                activeWorkspace={activeWorkspace}
                onResetWorkspace={() => setActiveWorkspace('ALL')}
                allCategories={allCategories}
                categoryMetaMap={categoryMetaMap}
                usdRate={usdRate}
                onOpenAuditModal={() => setIsAuditModalOpen(true)}
                onMarkAsPaid={handleMarkAsPaid}
                onEditSubscription={handleOpenEditModal}
                onDeleteSubscription={handleDelete}
                onOpenAddModal={handleOpenAddModal}
              />
            )}
          </section>
          </div>
        )}
      </main>

      {!showWelcomeHero && !showFirstRunGuide && (
        <MobileBottomNav
          activeTab={activeMobileTab}
          showAddFab={plansViewMode === 'list' && activeMobileTab === 'plans'}
          onNavigate={handleMobileNav}
          onOpenAddModal={handleOpenAddModal}
        />
      )}

      <AppModalsHost
        modals={modals}
        activeWorkspace={activeWorkspace}
        usdRate={usdRate}
        allCategories={allCategories}
        workspaceSubscriptions={workspaceSubscriptions}
        cashflow={cashflow}
        ledger={ledger}
        debtsState={debtsState}
        categorizationRules={categorizationRules}
        investmentsState={investmentsState}
        creditCardsState={creditCardsState}
        cloudAuth={cloudAuth}
        alerts={alerts}
        aiAssistant={aiAssistant}
        aiFinancialContext={aiFinancialContext}
        monthlyReportSnapshot={monthlyReportSnapshot}
        emailRedirectStatus={emailRedirectStatus}
        onClearEmailRedirect={() => setEmailRedirectStatus({ kind: 'none' })}
        onAddCategory={handleAddCategory}
        onSaveSubscription={handleSave}
        onUpdateSubscriptionStatus={handleUpdateSubscriptionStatus}
        onSaveIncome={handleSaveIncome}
        onSaveBill={handleSaveBill}
        onSaveTransaction={handleSaveTransaction}
        onSaveDebt={handleSaveDebt}
        onSaveCounterparty={handleSaveCounterparty}
        onSaveDebtEntry={handleSaveDebtEntry}
        onImportSpreadsheetTransactions={handleImportSpreadsheetTransactions}
        onSaveGoal={handleSaveGoal}
        onShowToast={showToast}
      />

      {!showWelcomeHero && !showFirstRunGuide && (
        <button
          type="button"
          onClick={() =>
            setTransactionModalState({ isOpen: true, editingTransaction: null })
          }
          aria-label="Lançamento rápido no extrato"
          title="Lançamento rápido (novo gasto ou receita)"
          className="fixed bottom-20 sm:bottom-6 right-5 z-40 h-12 px-4 rounded-full bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs shadow-xl shadow-emerald-500/20 inline-flex items-center gap-1.5 active:scale-95 transition-all"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Lançamento</span>
        </button>
      )}

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
