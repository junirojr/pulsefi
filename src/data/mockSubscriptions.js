export const CATEGORIES = [
  { id: 'Streaming', label: 'Streaming', color: '#f43f5e', iconName: 'Play' },
  { id: 'Software & Nuvem', label: 'Software & Nuvem', color: '#6366f1', iconName: 'Terminal' },
  { id: 'Saúde & Fitness', label: 'Saúde & Fitness', color: '#10b981', iconName: 'Activity' },
  { id: 'Educação', label: 'Educação', color: '#f59e0b', iconName: 'BookOpen' },
  { id: 'Outros', label: 'Outros', color: '#8b5cf6', iconName: 'CreditCard' },
];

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

export const getDefaultSubscriptions = () => [
  {
    id: 'sub_1',
    name: 'Spotify Premium',
    price: 21.90,
    cycle: 'monthly',
    category: 'Streaming',
    cardMeta: 'Mastercard •• 4242',
    dueDate: getOffsetDate(2),
  },
  {
    id: 'sub_2',
    name: 'GitHub Copilot Pro',
    price: 52.00,
    cycle: 'monthly',
    category: 'Software & Nuvem',
    cardMeta: 'Visa •• 8819',
    dueDate: getOffsetDate(5),
  },
  {
    id: 'sub_3',
    name: 'Academia SmartFit',
    price: 139.90,
    cycle: 'monthly',
    category: 'Saúde & Fitness',
    cardMeta: 'Débito automático',
    dueDate: getOffsetDate(12),
  },
  {
    id: 'sub_4',
    name: 'Amazon Prime Brasil',
    price: 166.80,
    cycle: 'annual',
    category: 'Streaming',
    cardMeta: 'Mastercard •• 4242',
    dueDate: getOffsetDate(21),
  },
  {
    id: 'sub_5',
    name: 'Plataforma Alura Plus',
    price: 1200.00,
    cycle: 'annual',
    category: 'Educação',
    cardMeta: 'Visa •• 1042',
    dueDate: getOffsetDate(4),
  },
];
