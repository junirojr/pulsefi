/**
 * Core domain constants for PulseFi.
 * Free of React and browser API dependencies.
 *
 * Note on Brazilian Portuguese domain literals ('Pessoal', 'Trabalho', category ids):
 * Kept verbatim in serialized domain records to preserve backward compatibility
 * with existing localStorage snapshots and Brazilian financial taxonomy.
 */

export const STORAGE_KEYS = {
  SUBSCRIPTIONS: 'subtrack_subscriptions_v2',
  CUSTOM_CATEGORIES: 'pulsefi_custom_categories_v1',
  MONTHLY_HISTORY: 'pulsefi_monthly_history_v1',
  EXPECTED_INCOMES: 'pulsefi_expected_incomes_v1',
  PAYABLE_BILLS: 'pulsefi_payable_bills_v1',
  TRANSACTIONS: 'pulsefi_transactions_v1',
  COUNTERPARTIES: 'pulsefi_counterparties_v1',
  DEBTS: 'pulsefi_debts_v1',
  DEBT_INSTALLMENTS: 'pulsefi_debt_installments_v1',
  DEBT_ENTRIES: 'pulsefi_debt_entries_v1',
  SAVINGS_GOALS: 'pulsefi_savings_goals_v1',
  CATEGORIZATION_RULES: 'pulsefi_categorization_rules_v1',
  DISMISSED_RECURRENCES: 'pulsefi_dismissed_recurrences_v1',
  INVESTMENTS: 'pulsefi_investments_v1',
  INVESTMENT_MOVEMENTS: 'pulsefi_investment_movements_v1',
  INVESTMENT_TARGETS: 'pulsefi_investment_targets_v1',
  CREDIT_CARDS: 'pulsefi_credit_cards_v1',
  CARD_INSTALLMENTS: 'pulsefi_card_installments_v1',
  BANK_ACCOUNTS: 'pulsefi_bank_accounts_v1',
  SHARED_EXPENSES: 'pulsefi_shared_expenses_v1',
  CATEGORY_BUDGETS: 'pulsefi_category_budgets_v1',
  PRIVACY_MODE: 'pulsefi_privacy_mode_v1',
  USD_RATE: 'pulsefi_usd_rate_v1',
  MONTHLY_BUDGET: 'pulsefi_monthly_budget_v1',
  AUTH_SESSION: 'pulsefi_auth_session_v1',
  CLOUD_CONFIG: 'pulsefi_cloud_config_v1',
  ALERT_PREFS: 'pulsefi_alert_prefs_v1',
  LAST_NOTIFIED: 'pulsefi_last_notified_v1',
  AI_CONSENT: 'pulsefi_ai_consent_v1',
  AI_CATEGORY_CACHE: 'pulsefi_ai_category_cache_v1',
  FIRST_RUN_GUIDE_DISMISSED: 'pulsefi_first_run_guide_dismissed_v1',
  NEXT_STEPS_CHECKLIST_DISMISSED: 'pulsefi_next_steps_dismissed_v1',
  PWA_BANNER_DISMISSED: 'pulsefi_pwa_banner_dismissed_v1',
};

export const AI_DEFAULT_MONTHLY_LIMIT = 30;
export const AI_MAX_BATCH_SIZE = 25;

export const FUNDING_SOURCES = [
  'Salário',
  'Freelance',
  'Investimentos',
  'Comissão',
  'Poupança',
  'Outros',
];

export const DEFAULT_ACCOUNTS = [
  'Conta Principal',
  'Nubank',
  'Inter',
  'Cartão de Crédito',
  'Carteira / Dinheiro',
  'Pix',
];

export const SUBSCRIPTION_STATUSES = [
  { id: 'active', label: 'Ativa' },
  { id: 'trial', label: 'Teste Grátis (Trial)' },
  { id: 'canceling', label: 'Cancelar antes de renovar' },
  { id: 'paused', label: 'Pausada' },
];

export const CUSTOM_CATEGORY_COLORS = [
  '#06b6d4',
  '#ec4899',
  '#f97316',
  '#84cc16',
  '#14b8a6',
  '#a855f7',
  '#eab308',
  '#38bdf8',
];

export const DEFAULT_USD_RATE = 5.80;
export const DEFAULT_MONTHLY_BUDGET = 400.00;
export const DEFAULT_PAYMENT_METHOD = 'Mastercard •• 4242';

export const CATEGORIES = [
  { id: 'Streaming', label: 'Streaming', color: '#f43f5e', iconName: 'Play' },
  { id: 'Software & Nuvem', label: 'Software & Nuvem', color: '#6366f1', iconName: 'Terminal' },
  { id: 'Saúde & Fitness', label: 'Saúde & Fitness', color: '#10b981', iconName: 'Activity' },
  { id: 'Educação', label: 'Educação', color: '#f59e0b', iconName: 'BookOpen' },
  { id: 'Outros', label: 'Outros', color: '#8b5cf6', iconName: 'CreditCard' },
];

export const LEDGER_CATEGORIES = [
  { id: 'Alimentação', label: 'Alimentação' },
  { id: 'Mercado', label: 'Mercado' },
  { id: 'Transporte', label: 'Transporte' },
  { id: 'Moradia', label: 'Moradia' },
  { id: 'Saúde & Fitness', label: 'Saúde & Fitness' },
  { id: 'Educação', label: 'Educação' },
  { id: 'Lazer', label: 'Lazer' },
  { id: 'Streaming', label: 'Streaming' },
  { id: 'Software & Nuvem', label: 'Software & Nuvem' },
  { id: 'Cartão de Crédito', label: 'Cartão de Crédito' },
  { id: 'Investimentos', label: 'Investimentos' },
  { id: 'Renda', label: 'Renda' },
  { id: 'Outros', label: 'Outros' },
];

export const CATEGORY_META = Object.fromEntries(
  CATEGORIES.map(({ id, color, iconName }) => [id, { color, iconName }])
);

export const WORKSPACES = [
  { id: 'ALL', label: 'Pessoal & Trabalho' },
  { id: 'Pessoal', label: 'Pessoal' },
  { id: 'Trabalho', label: 'Trabalho' },
];

export const CURRENCIES = [
  { id: 'BRL', label: 'BRL (R$)', symbol: 'R$' },
  { id: 'USD', label: 'USD (US$)', symbol: 'US$' },
];

export const CLOUD_PROVIDERS = [
  {
    id: 'local',
    shortLabel: 'Local/Demo',
    label: 'Modo Local / Sandbox',
    description: 'Funciona offline no navegador sem chaves externas.',
  },
  {
    id: 'firebase',
    shortLabel: 'Firebase',
    label: 'Firebase (Auth + Firestore)',
    description: 'Conecte seu projeto Firebase via API Key e Project ID.',
  },
  {
    id: 'supabase',
    shortLabel: 'Supabase',
    label: 'Supabase (Auth + Postgres)',
    description: 'Conecte sua URL e Anon Key do Supabase.',
  },
];

export const DEFAULT_ALERT_PREFS = {
  browserEnabled: false,
  daysBefore: 7,
  emailEnabled: false,
  emailAddress: '',
  emailDriver: 'webhook',
  webhookUrl: '',
  webhookSecret: '',
  emailjsServiceId: '',
  emailjsTemplateId: '',
  emailjsPublicKey: '',
};
