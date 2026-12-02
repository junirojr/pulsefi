import React from 'react';
import { Play, Terminal, Activity, BookOpen, CreditCard } from 'lucide-react';
import { CATEGORY_META } from '../domain/constants';

const ICON_COMPONENTS = {
  Play,
  Terminal,
  Activity,
  BookOpen,
  CreditCard,
};

/**
 * Renderiza o ícone correspondente à categoria da assinatura.
 */
export function CategoryIcon({ category, className = 'w-4 h-4' }) {
  const meta = CATEGORY_META[category] || CATEGORY_META['Outros'];
  const Icon = ICON_COMPONENTS[meta.iconName] || CreditCard;
  return <Icon className={className} />;
}
