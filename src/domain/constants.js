/**
 * Domínio: constantes de negócio do PulseFi.
 * Sem dependências de React ou APIs de navegador.
 */

export const STORAGE_KEYS = {
  SUBSCRIPTIONS: 'subtrack_subscriptions_v2',
  USD_RATE: 'pulsefi_usd_rate_v1',
  MONTHLY_BUDGET: 'pulsefi_monthly_budget_v1',
};

export const DEFAULT_USD_RATE = 5.80;
export const DEFAULT_MONTHLY_BUDGET = 400.00;

export const CATEGORIES = [
  { id: 'Streaming', label: 'Streaming', color: '#f43f5e', iconName: 'Play' },
  { id: 'Software & Nuvem', label: 'Software & Nuvem', color: '#6366f1', iconName: 'Terminal' },
  { id: 'Saúde & Fitness', label: 'Saúde & Fitness', color: '#10b981', iconName: 'Activity' },
  { id: 'Educação', label: 'Educação', color: '#f59e0b', iconName: 'BookOpen' },
  { id: 'Outros', label: 'Outros', color: '#8b5cf6', iconName: 'CreditCard' },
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
