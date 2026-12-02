export const CATEGORIES = [
  { id: 'Streaming', label: 'Streaming', color: '#f43f5e', iconName: 'Play' },
  { id: 'Software & Nuvem', label: 'Software & Nuvem', color: '#6366f1', iconName: 'Terminal' },
  { id: 'Saúde & Fitness', label: 'Saúde & Fitness', color: '#10b981', iconName: 'Activity' },
  { id: 'Educação', label: 'Educação', color: '#f59e0b', iconName: 'BookOpen' },
  { id: 'Outros', label: 'Outros', color: '#8b5cf6', iconName: 'CreditCard' },
];

export const WORKSPACES = [
  { id: 'ALL', label: 'Pessoal & Trabalho' },
  { id: 'Pessoal', label: 'Pessoal' },
  { id: 'Trabalho', label: 'Trabalho' },
];

export const CURRENCIES = [
  { id: 'BRL', label: 'BRL (R$)', symbol: 'R$' },
  { id: 'USD', label: 'USD (US$)', symbol: 'US$' },
];

export const DEFAULT_USD_RATE = 5.80;

export const CATEGORY_META = {
  'Streaming': { color: '#f43f5e', iconName: 'Play' },
  'Software & Nuvem': { color: '#6366f1', iconName: 'Terminal' },
  'Saúde & Fitness': { color: '#10b981', iconName: 'Activity' },
  'Educação': { color: '#f59e0b', iconName: 'BookOpen' },
  'Outros': { color: '#8b5cf6', iconName: 'CreditCard' },
};

export const getOffsetDate = (daysOffset) => {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

export const advanceBillingDate = (dateStr, cycle) => {
  const [yyyy, mm, dd] = (dateStr || getOffsetDate(0)).split('-').map(Number);
  const next = new Date(yyyy, mm - 1, dd);
  if (cycle === 'annual') {
    next.setFullYear(next.getFullYear() + 1);
  } else {
    const targetMonth = next.getMonth() + 1;
    next.setMonth(targetMonth);
    // Clamp overflow (e.g. Jan 31 -> Feb 28)
    if (next.getMonth() !== targetMonth % 12) {
      next.setDate(0);
    }
  }
  const ny = next.getFullYear();
  const nm = String(next.getMonth() + 1).padStart(2, '0');
  const nd = String(next.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
};

export const getDefaultSubscriptions = () => [
  {
    id: 'sub_1',
    name: 'Spotify Premium',
    price: 21.90,
    currency: 'BRL',
    cycle: 'monthly',
    category: 'Streaming',
    workspace: 'Pessoal',
    cardMeta: 'Mastercard •• 4242',
    dueDate: getOffsetDate(2),
  },
  {
    id: 'sub_2',
    name: 'GitHub Copilot Pro',
    price: 10.00,
    currency: 'USD',
    cycle: 'monthly',
    category: 'Software & Nuvem',
    workspace: 'Trabalho',
    cardMeta: 'Visa •• 8819',
    dueDate: getOffsetDate(5),
  },
  {
    id: 'sub_3',
    name: 'Academia SmartFit',
    price: 139.90,
    currency: 'BRL',
    cycle: 'monthly',
    category: 'Saúde & Fitness',
    workspace: 'Pessoal',
    cardMeta: 'Débito automático',
    dueDate: getOffsetDate(12),
  },
  {
    id: 'sub_4',
    name: 'Amazon Prime Brasil',
    price: 166.80,
    currency: 'BRL',
    cycle: 'annual',
    category: 'Streaming',
    workspace: 'Pessoal',
    cardMeta: 'Mastercard •• 4242',
    dueDate: getOffsetDate(21),
  },
  {
    id: 'sub_5',
    name: 'Plataforma Alura Plus',
    price: 1200.00,
    currency: 'BRL',
    cycle: 'annual',
    category: 'Educação',
    workspace: 'Trabalho',
    cardMeta: 'Visa •• 1042',
    dueDate: getOffsetDate(4),
  },
];
