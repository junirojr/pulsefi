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

export function CategoryIcon({ category, className = 'w-4 h-4' }) {
  const categoryMeta = CATEGORY_META[category] || CATEGORY_META['Outros'];
  const IconComponent = ICON_COMPONENTS[categoryMeta.iconName] || CreditCard;
  return <IconComponent className={className} aria-hidden="true" />;
}
