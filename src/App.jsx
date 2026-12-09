import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  Suspense,
  lazy,
} from 'react';
import {
  ShieldCheck,
  SearchX,
  Plus,
  List,
  Calendar,
  Sparkles,
  Wallet,
  Receipt,
  HandCoins,
  Target,
  TrendingUp,
  LayoutDashboard,
  CreditCard,
} from 'lucide-react';
import {
  calculateAnnualCashflowProjection,
  calculateCategoryBreakdown,
  calculateFinancialMetrics,
  filterAndSortSubscriptions,
  getOffsetDate,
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
import { formatCurrency, formatRateBR, formatShortDate } from './domain/formatters';
import {
  exportBackupToJson,
  exportSubscriptionsToCsv,
  parseBackupJsonFile,
} from './services/transferService';
import { exportMonthlyReportToCsv } from './services/monthlyReportService';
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
import { Header } from './components/Header';
import { FinancialSummaryCard } from './components/FinancialSummaryCard';
import { UpcomingBillsCard } from './components/UpcomingBillsCard';
import { SubscriptionFilters } from './components/SubscriptionFilters';
import { SubscriptionRow } from './components/SubscriptionRow';
import { OnboardingGuide } from './components/OnboardingGuide';
import { GuestModeBanner } from './components/GuestModeBanner';
import { WelcomeHeroChecklist } from './components/WelcomeHeroChecklist';
import { ProjectedSurplusCard } from './components/ProjectedSurplusCard';
import { MobileBottomNav } from './components/MobileBottomNav';
import { Toast } from './components/Toast';

const CategoryDistributionCard = lazy(() =>
  import('./components/CategoryDistributionCard')
);
const CashflowProjectionCard = lazy(() =>
  import('./components/CashflowProjectionCard')
);
const InsightsPanelCard = lazy(() => import('./components/InsightsPanelCard'));
const BillingCalendarCard = lazy(() =>
  import('./components/BillingCalendarCard')
);
const SubscriptionAuditModal = lazy(() =>
  import('./components/SubscriptionAuditModal')
);
const MonthlyCashflowPanel = lazy(() =>
  import('./components/MonthlyCashflowPanel')
);
const CashflowItemModal = lazy(() =>
  import('./components/CashflowItemModal')
);
const LedgerPanel = lazy(() => import('./components/LedgerPanel'));
const TransactionModal = lazy(() => import('./components/TransactionModal'));
const StatementImportModal = lazy(() =>
  import('./components/StatementImportModal')
);
const CategorizationRulesModal = lazy(() =>
  import('./components/CategorizationRulesModal')
);
const MonthlyReportModal = lazy(() =>
  import('./components/MonthlyReportModal')
);
const InvestmentsPanel = lazy(() =>
  import('./components/InvestmentsPanel')
);
const InvestmentModal = lazy(() =>
  import('./components/InvestmentModal')
);
const InvestmentMovementModal = lazy(() =>
  import('./components/InvestmentMovementModal')
);
const ConsolidatedKpisCard = lazy(() =>
  import('./components/ConsolidatedKpisCard')
);
const CreditCardsPanel = lazy(() =>
  import('./components/CreditCardsPanel').then((mod) => ({
    default: mod.CreditCardsPanel,
  }))
);
const CreditCardModal = lazy(() =>
  import('./components/CreditCardModal').then((mod) => ({
    default: mod.CreditCardModal,
  }))
);
const CategoryBudgetsCard = lazy(() =>
  import('./components/CategoryBudgetsCard').then((mod) => ({
    default: mod.CategoryBudgetsCard,
  }))
);
const BankAccountsCard = lazy(() =>
  import('./components/BankAccountsCard').then((mod) => ({
    default: mod.BankAccountsCard,
  }))
);
const EmergencyFundCard = lazy(() =>
  import('./components/EmergencyFundCard').then((mod) => ({
    default: mod.EmergencyFundCard,
  }))
);
const MonthlyComparisonCard = lazy(() =>
  import('./components/MonthlyComparisonCard').then((mod) => ({
    default: mod.MonthlyComparisonCard,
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
const DebtModal = lazy(() => import('./components/DebtModal'));
const GoalsPanel = lazy(() => import('./components/GoalsPanel'));
const GoalModal = lazy(() => import('./components/GoalModal'));
const CounterpartyModal = lazy(() =>
  import('./components/DebtModal').then((mod) => ({
    default: mod.CounterpartyModal,
  }))
);
const DebtEntryModal = lazy(() =>
  import('./components/DebtModal').then((mod) => ({
    default: mod.DebtEntryModal,
  }))
);
const SubscriptionModal = lazy(() => import('./components/SubscriptionModal'));
const CloudAccountModal = lazy(() => import('./components/CloudAccountModal'));
const PrivacyPolicyModal = lazy(() => import('./components/PrivacyPolicyModal'));
const EmailConfirmedModal = lazy(() => import('./components/EmailConfirmedModal'));
const AiAssistantModal = lazy(() => import('./components/AiAssistantModal'));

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
  const { canInstall: canInstallPwa, promptInstall } = usePwaInstall();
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
    setIsAuditModalOpen(false);
    setCashflowModalState({ isOpen: false, mode: 'income', editingItem: null });
    setTransactionModalState({ isOpen: false, editingTransaction: null });
    setIsStatementImportOpen(false);
    setIsRulesModalOpen(false);
    setIsReportModalOpen(false);
    setGoalModalState({ isOpen: false, editingGoal: null });
    setDebtModalState({ isOpen: false, defaultCounterpartyId: '' });
    setCounterpartyModalState({ isOpen: false, editingCounterparty: null });
    setDebtEntryModalState({
      isOpen: false,
      debt: null,
      initialEntryType: 'payment',
    });
    setIsModalOpen(false);
    setEditingSub(null);
    setPresetService(null);
    setHasDismissedWelcome(false);
  }, [
    clearAll,
    clearCustomCategories,
    clearMonthlyHistory,
    resetRate,
    clearBudget,
    alerts.resetAlertPrefs,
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

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState(null);
  const [presetService, setPresetService] = useState(null);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [plansViewMode, setPlansViewMode] = useState('dashboard');
  const [cashflowModalState, setCashflowModalState] = useState({
    isOpen: false,
    mode: 'income',
    editingItem: null,
  });
  const [transactionModalState, setTransactionModalState] = useState({
    isOpen: false,
    editingTransaction: null,
  });
  const [isStatementImportOpen, setIsStatementImportOpen] = useState(false);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [investmentModalState, setInvestmentModalState] = useState({
    isOpen: false,
    editingInvestment: null,
  });
  const [investmentMovementModalState, setInvestmentMovementModalState] =
    useState({
      isOpen: false,
      investment: null,
    });
  const [dismissedRecurrenceIds, setDismissedRecurrenceIds] = useState(() => {
    const stored = readStorageJSON(STORAGE_KEYS.DISMISSED_RECURRENCES, []);
    if (Array.isArray(stored)) return stored;
    return [];
  });
  const [goalModalState, setGoalModalState] = useState({
    isOpen: false,
    editingGoal: null,
  });
  const [debtModalState, setDebtModalState] = useState({
    isOpen: false,
    defaultCounterpartyId: '',
  });
  const [counterpartyModalState, setCounterpartyModalState] = useState({
    isOpen: false,
    editingCounterparty: null,
  });
  const [debtEntryModalState, setDebtEntryModalState] = useState({
    isOpen: false,
    debt: null,
    initialEntryType: 'payment',
  });
  const [hasDismissedWelcome, setHasDismissedWelcome] = useState(false);
  const [emailRedirectStatus, setEmailRedirectStatus] = useState(() =>
    inspectAuthRedirectStatus()
  );
  const [cloudModalState, setCloudModalState] = useState({
    isOpen: false,
    tab: 'cloud',
    authMode: 'login',
  });

  useEffect(() => {
    if (!cloudAuth.pendingMfaChallenge) return;
    setCloudModalState({ isOpen: true, tab: 'cloud', authMode: 'login' });
  }, [cloudAuth.pendingMfaChallenge]);
  const [creditCardModalState, setCreditCardModalState] = useState({
    isOpen: false,
    editingCard: null,
  });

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
  const hasAnyCashflowRecords =
    cashflow.expectedIncomes.length > 0 || cashflow.payableBills.length > 0;
  const hasAnyFinancialItems =
    subscriptions.length > 0 ||
    hasAnyCashflowRecords ||
    ledger.transactions.length > 0 ||
    debtsState.debts.length > 0 ||
    debtsState.counterparties.length > 0 ||
    savingsGoals.goals.length > 0;
  const hasActiveAlerts =
    alerts.alertSummary.count > 0 || alerts.alertPrefs.browserEnabled;
  const showWelcomeHero =
    !cloudAuth.session &&
    !hasAnyFinancialItems &&
    !hasDismissedWelcome;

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

        {!showWelcomeHero && !cloudAuth.session && (
          <GuestModeBanner
            onOpenAccountModal={() =>
              setCloudModalState({ isOpen: true, tab: 'cloud', authMode: 'signup' })
            }
          />
        )}

        {!showWelcomeHero && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <aside
            aria-label="Resumo financeiro e distribuição"
            className="lg:col-span-4 space-y-5 sm:space-y-6"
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
            className="lg:col-span-8 space-y-4"
          >
            <h2 id="subscriptions-list-heading" className="sr-only">
              Projeção anual e gerenciamento de assinaturas
            </h2>

            {subscriptions.length === 0 && (
              <OnboardingGuide
                isAuthenticated={Boolean(cloudAuth.session)}
                monthlyBudget={monthlyBudget}
                onOpenAddModal={handleOpenAddModal}
                onQuickAddService={handleOpenQuickAddService}
                onOpenAccountModal={() =>
                  setCloudModalState({ isOpen: true, tab: 'cloud' })
                }
                onUpdateBudget={handleUpdateBudget}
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
            <div className="sticky top-14 z-30 -mx-1 px-1 py-1.5 bg-neutral-950/90 backdrop-blur-md">
              <div
                role="tablist"
                aria-label="Modo de visualização financeira"
                className="flex items-center gap-1 bg-neutral-900/90 p-1 rounded-lg border border-white/[0.08] overflow-x-auto no-scrollbar sm:flex-wrap"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={plansViewMode === 'dashboard'}
                  onClick={() => setPlansViewMode('dashboard')}
                  className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${resolveViewToggleClass(
                    plansViewMode === 'dashboard'
                  )}`}
                >
                  <LayoutDashboard className="w-3.5 h-3.5" aria-hidden="true" />
                  Dashboard
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={plansViewMode === 'cashflow'}
                  onClick={() => setPlansViewMode('cashflow')}
                  className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${resolveViewToggleClass(
                    plansViewMode === 'cashflow'
                  )}`}
                >
                  <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                  Contas &amp; Renda
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={plansViewMode === 'cards'}
                  onClick={() => setPlansViewMode('cards')}
                  className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${resolveViewToggleClass(
                    plansViewMode === 'cards'
                  )}`}
                >
                  <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                  Cartões
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={plansViewMode === 'ledger'}
                  onClick={() => setPlansViewMode('ledger')}
                  className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${resolveViewToggleClass(
                    plansViewMode === 'ledger'
                  )}`}
                >
                  <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
                  Extrato
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={plansViewMode === 'list'}
                  onClick={() => setPlansViewMode('list')}
                  className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${resolveViewToggleClass(
                    plansViewMode === 'list'
                  )}`}
                >
                  <List className="w-3.5 h-3.5" aria-hidden="true" />
                  Assinaturas
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={plansViewMode === 'debts'}
                  onClick={() => setPlansViewMode('debts')}
                  className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${resolveViewToggleClass(
                    plansViewMode === 'debts'
                  )}`}
                >
                  <HandCoins className="w-3.5 h-3.5" aria-hidden="true" />
                  Dívidas
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={plansViewMode === 'goals'}
                  onClick={() => setPlansViewMode('goals')}
                  className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${resolveViewToggleClass(
                    plansViewMode === 'goals'
                  )}`}
                >
                  <Target className="w-3.5 h-3.5" aria-hidden="true" />
                  Metas
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={plansViewMode === 'investments'}
                  onClick={() => setPlansViewMode('investments')}
                  className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${resolveViewToggleClass(
                    plansViewMode === 'investments'
                  )}`}
                >
                  <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                  Investimentos
                </button>
                {hasAnyFinancialItems && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={plansViewMode === 'calendar'}
                    onClick={() => setPlansViewMode('calendar')}
                    className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${resolveViewToggleClass(
                      plansViewMode === 'calendar'
                    )}`}
                  >
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    Calendário
                  </button>
                )}
              </div>
            </div>

            {plansViewMode === 'dashboard' && (
              <div className="space-y-4">
                <Suspense
                  fallback={
                    <div className="h-56 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
                  }
                >
                  <ConsolidatedKpisCard
                    kpis={consolidatedKpis}
                    ledger6MonthEvolution={ledger6MonthEvolution}
                  />
                </Suspense>

                <Suspense
                  fallback={
                    <div className="h-44 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
                  }
                >
                  <CategoryBudgetsCard
                    usage={categoryBudgetsState.usage}
                    selectedMonth={cashflow.selectedMonth}
                    onSaveBudget={(category, limit) => {
                      categoryBudgetsState.saveCategoryBudget(category, limit);
                      showToast(`Teto de ${category} salvo!`);
                    }}
                    onDeleteBudget={(budgetId) => {
                      categoryBudgetsState.deleteCategoryBudget(budgetId);
                      showToast('Teto removido.');
                    }}
                  />
                </Suspense>

                <Suspense fallback={null}>
                  <EmergencyFundCard
                    bankAccounts={wave9.bankAccounts}
                    investments={investmentsState.investments}
                    transactions={ledger.transactions}
                    payableBills={cashflow.payableBills}
                    monthlySubscriptionsBrl={metrics.monthlyTotal}
                    selectedMonth={cashflow.selectedMonth}
                  />
                </Suspense>

                <Suspense fallback={null}>
                  <BankAccountsCard
                    accounts={wave9.bankAccounts}
                    summary={wave9.bankAccountsSummary}
                    onSaveAccount={(draft, id) => {
                      wave9.saveBankAccount(draft, id);
                      showToast('Saldo da conta atualizado!');
                    }}
                    onDeleteAccount={(id) => {
                      wave9.deleteBankAccount(id);
                      showToast('Conta removida.');
                    }}
                  />
                </Suspense>

                <Suspense fallback={null}>
                  <MonthlyComparisonCard comparison={monthComparison} />
                </Suspense>

                <Suspense
                  fallback={
                    <div className="h-56 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
                  }
                >
                  <CashflowProjectionCard
                    projection={cashflowProjection}
                    consolidatedMonths={consolidated12MonthCashflow}
                    monthlyBudget={monthlyBudget}
                  />
                </Suspense>

                {subscriptions.length > 0 && (
                  <Suspense
                    fallback={
                      <div className="h-44 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
                    }
                  >
                    <InsightsPanelCard
                      topVillain={topVillain}
                      paymentBreakdown={paymentBreakdown}
                      personalInflation={personalInflation}
                      pausedSavings={pausedSavings}
                      monthlyHistory={monthlyHistory}
                    />
                  </Suspense>
                )}
              </div>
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

            {plansViewMode === 'list' && subscriptions.length > 0 && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-neutral-400">
                    Gerencie seus planos recorrentes ou revise gastos desnecessários.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsAuditModalOpen(true)}
                    className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/25 text-xs font-medium transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    Faxina de Assinaturas
                  </button>
                </div>

                <SubscriptionFilters
                  searchInputRef={searchInputRef}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  activeCategory={activeCategory}
                  onCategoryChange={setActiveCategory}
                  categories={allCategories}
                  visibleCount={filteredSubscriptions.length}
                />

                {hasVisibleSubscriptions && (
                  <ul className="space-y-2" role="list">
                    {filteredSubscriptions.map((subscription) => (
                      <SubscriptionRow
                        key={subscription.id}
                        subscription={subscription}
                        usdRate={usdRate}
                        categoryMetaMap={categoryMetaMap}
                        onMarkAsPaid={handleMarkAsPaid}
                        onEdit={handleOpenEditModal}
                        onDelete={handleDelete}
                      />
                    ))}
                  </ul>
                )}

                {!hasVisibleSubscriptions && subscriptions.length > 0 && (
                  <div className="text-center py-12 px-4 bg-neutral-900/40 rounded-xl border border-dashed border-white/10">
                    <div className="w-10 h-10 mx-auto rounded-lg bg-neutral-800/80 flex items-center justify-center text-neutral-400 mb-3">
                      <SearchX className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-xs font-semibold text-neutral-200">
                      {resolveEmptyStateTitle(subscriptions.length)}
                    </h3>
                    <p className="text-[11px] text-neutral-500 mt-1 max-w-xs mx-auto">
                      {resolveEmptyStateDescription(subscriptions.length)}
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-3">
                      {activeWorkspace !== 'ALL' && (
                        <button
                          type="button"
                          onClick={() => setActiveWorkspace('ALL')}
                          className="min-h-[36px] text-xs text-emerald-400 hover:text-emerald-300 underline font-medium"
                        >
                          Ver todos os workspaces
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleOpenAddModal}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-neutral-200 text-neutral-950 font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                        Nova Assinatura
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
          </div>
        )}
      </main>

      <MobileBottomNav
        activeTab={activeMobileTab}
        showAddFab={plansViewMode === 'list' && activeMobileTab === 'plans'}
        onNavigate={handleMobileNav}
        onOpenAddModal={handleOpenAddModal}
      />

      {isModalOpen && (
        <Suspense fallback={null}>
          <SubscriptionModal
            isOpen={isModalOpen}
            editingSub={editingSub}
            initialPreset={presetService}
            defaultWorkspace={activeWorkspace}
            usdRate={usdRate}
            categories={allCategories}
            onAddCategory={handleAddCategory}
            onClose={() => {
              setIsModalOpen(false);
              setPresetService(null);
            }}
            onSave={handleSave}
          />
        </Suspense>
      )}

      {cloudModalState.isOpen && (
        <Suspense fallback={null}>
          <CloudAccountModal
            isOpen={cloudModalState.isOpen}
            initialTab={cloudModalState.tab}
            initialAuthMode={cloudModalState.authMode || 'login'}
            onClose={() =>
              setCloudModalState((previous) => ({ ...previous, isOpen: false }))
            }
            cloudAuth={cloudAuth}
            alerts={alerts}
            onShowToast={showToast}
            onOpenPrivacyPolicy={() => setIsPrivacyOpen(true)}
          />
        </Suspense>
      )}

      {isPrivacyOpen && (
        <Suspense fallback={null}>
          <PrivacyPolicyModal
            isOpen={isPrivacyOpen}
            onClose={() => setIsPrivacyOpen(false)}
          />
        </Suspense>
      )}

      {cashflowModalState.isOpen && (
        <Suspense fallback={null}>
          <CashflowItemModal
            isOpen={cashflowModalState.isOpen}
            mode={cashflowModalState.mode}
            editingItem={cashflowModalState.editingItem}
            selectedMonth={cashflow.selectedMonth}
            categories={allCategories}
            onClose={() =>
              setCashflowModalState({
                isOpen: false,
                mode: 'income',
                editingItem: null,
              })
            }
            onSaveIncome={handleSaveIncome}
            onSaveBill={handleSaveBill}
          />
        </Suspense>
      )}

      {transactionModalState.isOpen && (
        <Suspense fallback={null}>
          <TransactionModal
            isOpen={transactionModalState.isOpen}
            editingTransaction={transactionModalState.editingTransaction}
            selectedMonth={cashflow.selectedMonth}
            categories={allCategories}
            onClose={() =>
              setTransactionModalState({
                isOpen: false,
                editingTransaction: null,
              })
            }
            onSave={handleSaveTransaction}
          />
        </Suspense>
      )}

      {debtModalState.isOpen && (
        <Suspense fallback={null}>
          <DebtModal
            isOpen={debtModalState.isOpen}
            counterparties={debtsState.counterparties}
            selectedMonth={cashflow.selectedMonth}
            defaultCounterpartyId={debtModalState.defaultCounterpartyId}
            onClose={() =>
              setDebtModalState({ isOpen: false, defaultCounterpartyId: '' })
            }
            onSaveDebt={handleSaveDebt}
            onSaveCounterparty={(personDraft) =>
              debtsState.saveCounterparty(personDraft)
            }
          />
        </Suspense>
      )}

      {counterpartyModalState.isOpen && (
        <Suspense fallback={null}>
          <CounterpartyModal
            isOpen={counterpartyModalState.isOpen}
            editingCounterparty={counterpartyModalState.editingCounterparty}
            onClose={() =>
              setCounterpartyModalState({
                isOpen: false,
                editingCounterparty: null,
              })
            }
            onSave={handleSaveCounterparty}
          />
        </Suspense>
      )}

      {debtEntryModalState.isOpen && (
        <Suspense fallback={null}>
          <DebtEntryModal
            isOpen={debtEntryModalState.isOpen}
            debt={debtEntryModalState.debt}
            initialEntryType={debtEntryModalState.initialEntryType}
            onClose={() =>
              setDebtEntryModalState({
                isOpen: false,
                debt: null,
                initialEntryType: 'payment',
              })
            }
            onSave={handleSaveDebtEntry}
          />
        </Suspense>
      )}

      {isStatementImportOpen && (
        <Suspense fallback={null}>
          <StatementImportModal
            isOpen={isStatementImportOpen}
            existingTransactions={ledger.transactions}
            categorizationRules={categorizationRules.rules}
            onClose={() => setIsStatementImportOpen(false)}
            onImportTransactions={handleImportSpreadsheetTransactions}
          />
        </Suspense>
      )}

      {isRulesModalOpen && (
        <Suspense fallback={null}>
          <CategorizationRulesModal
            isOpen={isRulesModalOpen}
            rules={categorizationRules.rules}
            transactions={ledger.transactions}
            customCategories={allCategories}
            onSaveRule={(draft, existingId) => {
              categorizationRules.saveRule(draft, existingId);
              showToast(resolveRuleSavedToast(existingId));
            }}
            onToggleRuleActive={(ruleId) => {
              categorizationRules.toggleRuleActive(ruleId);
            }}
            onDeleteRule={(ruleId) => {
              categorizationRules.deleteRule(ruleId);
              showToast('Regra removida.', 'info');
            }}
            onApplyRulesToLedger={(updates) => {
              const updatedCount = ledger.recategorizeTransactionsBatch(updates);
              if (updatedCount > 0) {
                showToast(
                  `${updatedCount} lançamento(s) recategorizado(s) automaticamente!`
                );
              }
            }}
            onClose={() => setIsRulesModalOpen(false)}
          />
        </Suspense>
      )}

      {isReportModalOpen && (
        <Suspense fallback={null}>
          <MonthlyReportModal
            isOpen={isReportModalOpen}
            snapshot={monthlyReportSnapshot}
            onExportCsv={(snapshot) => {
              exportMonthlyReportToCsv(snapshot);
              showToast('Relatório CSV exportado!');
            }}
            onClose={() => setIsReportModalOpen(false)}
          />
        </Suspense>
      )}

      {isAiModalOpen && (
        <Suspense fallback={null}>
          <AiAssistantModal
            isOpen={isAiModalOpen}
            onClose={() => setIsAiModalOpen(false)}
            aiState={aiAssistant}
            financialContext={aiFinancialContext}
            transactions={ledger.transactions}
            categorizationRules={categorizationRules.rules}
            categories={allCategories}
            onSaveTransaction={(draft) => ledger.saveTransaction(draft)}
            onRecategorizeBatch={(updates) =>
              ledger.recategorizeTransactionsBatch(updates)
            }
            onSaveCategorizationRule={(ruleDraft) =>
              categorizationRules.saveRule(ruleDraft)
            }
            onOpenCloudModal={() =>
              setCloudModalState({ isOpen: true, tab: 'cloud', authMode: 'signup' })
            }
            onShowToast={showToast}
          />
        </Suspense>
      )}

      {investmentModalState.isOpen && (
        <Suspense fallback={null}>
          <InvestmentModal
            isOpen={investmentModalState.isOpen}
            editingInvestment={investmentModalState.editingInvestment}
            onSave={(draft, existingId) => {
              investmentsState.saveInvestment(draft, existingId);
              setInvestmentModalState({ isOpen: false, editingInvestment: null });
              showToast(resolveInvestmentSavedToast(existingId));
            }}
            onClose={() =>
              setInvestmentModalState({ isOpen: false, editingInvestment: null })
            }
          />
        </Suspense>
      )}

      {investmentMovementModalState.isOpen && (
        <Suspense fallback={null}>
          <InvestmentMovementModal
            isOpen={investmentMovementModalState.isOpen}
            investment={investmentMovementModalState.investment}
            onSaveMovement={(draft) => {
              investmentsState.recordMovement(draft);
              setInvestmentMovementModalState({ isOpen: false, investment: null });
              showToast('Movimentação registrada!');
            }}
            onClose={() =>
              setInvestmentMovementModalState({ isOpen: false, investment: null })
            }
          />
        </Suspense>
      )}

      {goalModalState.isOpen && (
        <Suspense fallback={null}>
          <GoalModal
            isOpen={goalModalState.isOpen}
            editingGoal={goalModalState.editingGoal}
            onClose={() =>
              setGoalModalState({ isOpen: false, editingGoal: null })
            }
            onSave={handleSaveGoal}
          />
        </Suspense>
      )}

      {isAuditModalOpen && (
        <Suspense fallback={null}>
          <SubscriptionAuditModal
            isOpen={isAuditModalOpen}
            subscriptions={workspaceSubscriptions}
            usdRate={usdRate}
            onUpdateStatus={handleUpdateSubscriptionStatus}
            onClose={() => setIsAuditModalOpen(false)}
          />
        </Suspense>
      )}

      {emailRedirectStatus.kind !== 'none' && (
        <Suspense fallback={null}>
          <EmailConfirmedModal
            redirectStatus={emailRedirectStatus}
            isAuthenticated={Boolean(cloudAuth.session)}
            onGoToLogin={() => {
              setEmailRedirectStatus({ kind: 'none' });
              setCloudModalState({ isOpen: true, tab: 'cloud' });
            }}
            onClose={() => setEmailRedirectStatus({ kind: 'none' })}
          />
        </Suspense>
      )}

      {creditCardModalState.isOpen && (
        <Suspense fallback={null}>
          <CreditCardModal
            isOpen={creditCardModalState.isOpen}
            editingCard={creditCardModalState.editingCard}
            onClose={() =>
              setCreditCardModalState({ isOpen: false, editingCard: null })
            }
            onSave={(draft, existingId) => {
              creditCardsState.saveCard(draft, existingId);
              showToast('Cartão salvo com sucesso!');
            }}
          />
        </Suspense>
      )}

      {!showWelcomeHero && (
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

function resolveCleanedUrl(pathname, search) {
  if (search) return `${pathname}?${search}`;
  return pathname;
}

function selectSubscriptionsByWorkspace(subscriptions, activeWorkspace) {
  if (activeWorkspace === 'ALL') return subscriptions;
  return subscriptions.filter(
    (subscription) => subscription.workspace === activeWorkspace
  );
}

function resolveSavedToastMessage(serviceName, existingId) {
  if (existingId) return `"${serviceName}" atualizado.`;
  return `"${serviceName}" adicionado com sucesso.`;
}

function resolveBudgetSavedToastMessage(savedBudget) {
  if (savedBudget) return `Meta mensal definida: ${formatCurrency(savedBudget)}`;
  return 'Meta de orçamento removida.';
}

function resolveEmptyStateTitle(totalCount) {
  if (totalCount === 0) return 'Nenhuma assinatura cadastrada ainda';
  return 'Nenhuma assinatura encontrada';
}

function resolveEmptyStateDescription(totalCount) {
  if (totalCount === 0) {
    return 'Comece adicionando sua primeira assinatura para acompanhar gastos e vencimentos.';
  }
  return 'Nenhum resultado corresponde aos filtros ou workspace selecionado.';
}

function resolveViewToggleClass(isSelected) {
  if (isSelected) return 'bg-white text-neutral-950 shadow-sm';
  return 'text-neutral-400 hover:text-white';
}

function resolveStatusToastMessage(nextStatus) {
  if (nextStatus === 'paused') {
    return 'Assinatura pausada! Economia somada no Raio-X.';
  }
  if (nextStatus === 'canceling') {
    return 'Marcada para cancelar antes da próxima renovação.';
  }
  return 'Status da assinatura atualizado.';
}

function resolveIncomeToggleToast(description, nextStatus) {
  if (nextStatus === 'received') {
    return `Receita "${description}" marcada como recebida!`;
  }
  return `Receita "${description}" voltou para prevista.`;
}

function resolveBillToggleToast(name, nextStatus) {
  if (nextStatus === 'paid') {
    return `Conta "${name}" marcada como paga!`;
  }
  return `Conta "${name}" reaberta como pendente.`;
}

function resolveNextInstallmentTargetStatus(currentStatus) {
  if (currentStatus === 'paid') return 'pending';
  return 'paid';
}

function resolveInstallmentToggleToast(installment, debt, nextStatus) {
  const ratio = `${installment.installmentNumber}/${installment.totalInstallments}`;
  if (nextStatus === 'paid') {
    return `Parcela ${ratio} de "${debt.title}" quitada e lançada no Extrato!`;
  }
  return `Parcela ${ratio} de "${debt.title}" reaberta.`;
}

function resolveDebtEntrySavedToast(entryType) {
  if (entryType === 'payment') {
    return 'Pagamento registrado e lançado no Extrato!';
  }
  return 'Cobrança adicionada à dívida informal.';
}

function resolveImportedTargetMonth(drafts, currentMonth) {
  if (!Array.isArray(drafts) || drafts.length === 0) return currentMonth;

  const hasCurrentMonth = drafts.some(
    (draft) => String(draft?.occurredDate || '').slice(0, 7) === currentMonth
  );
  if (hasCurrentMonth) return currentMonth;

  let latestMonth = null;
  for (const draft of drafts) {
    const monthKey = String(draft?.occurredDate || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(monthKey)) continue;
    if (!latestMonth || monthKey > latestMonth) {
      latestMonth = monthKey;
    }
  }
  return latestMonth || currentMonth;
}

function resolveRuleSavedToast(existingId) {
  if (existingId) return 'Regra atualizada!';
  return 'Regra de categorização criada!';
}

function resolveRecurringFundingSource(category) {
  const normalized = String(category || '').trim();
  if (normalized && normalized !== 'Renda') return normalized;
  return 'Outros';
}

function resolveInvestmentSavedToast(existingId) {
  if (existingId) return 'Investimento atualizado!';
  return 'Investimento cadastrado!';
}
