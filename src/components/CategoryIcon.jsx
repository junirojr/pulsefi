import React from 'react';
import { Play, Terminal, Activity, BookOpen, CreditCard, Tag } from 'lucide-react';
import { CATEGORY_META } from '../domain/constants';

const ICON_COMPONENTS = {
  Play,
  Terminal,
  Activity,
  BookOpen,
  CreditCard,
  Tag,
};

export function CategoryIcon({
  category,
  categoryMetaMap = CATEGORY_META,
  className = 'w-4 h-4',
}) {
  const categoryMeta =
    categoryMetaMap[category] || CATEGORY_META[category] || { iconName: 'Tag' };
  const IconComponent = ICON_COMPONENTS[categoryMeta.iconName] || Tag;
  return <IconComponent className={className} aria-hidden="true" />;
}
