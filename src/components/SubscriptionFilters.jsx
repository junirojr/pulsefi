import React from 'react';
import { Search, X } from 'lucide-react';
import { CATEGORIES } from '../domain/constants';

/**
 * Search landmark and segmented category filter pills.
 */
export function SubscriptionFilters({
  searchInputRef,
  searchQuery,
  onSearchChange,
  activeCategory,
  onCategoryChange,
  categories = CATEGORIES,
  visibleCount,
}) {
  const itemNoun = resolveVisibleItemNoun(visibleCount);
  const allButtonClass = resolveCategoryPillClass(activeCategory === 'ALL');

  return (
    <div className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-3 subtle-ring space-y-3">
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <search className="relative flex-1">
          <label htmlFor="subscription-search-input" className="sr-only">
            Filtrar assinaturas por nome, categoria, workspace ou cartão
          </label>
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="subscription-search-input"
            ref={searchInputRef}
            value={searchQuery}
            onChange={(changeEvent) => onSearchChange(changeEvent.target.value)}
            placeholder="Filtrar por serviço, categoria, workspace ou cartão..."
            type="search"
            className="w-full min-h-[40px] sm:min-h-0 bg-neutral-950 border border-white/[0.08] rounded-lg py-1.5 pl-8 pr-8 text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-neutral-400 transition-all font-sans"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpar busca"
              className="min-h-[32px] min-w-[32px] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </search>

        <div className="flex items-center justify-between sm:justify-end gap-2 text-xs text-neutral-400 px-1">
          <span className="text-[11px] text-neutral-500">
            Ordenado por vencimento • Exibindo:
          </span>
          <span className="font-medium text-neutral-300 tabular-nums">
            {visibleCount} {itemNoun}
          </span>
        </div>
      </div>

      <div
        role="group"
        aria-label="Filtrar por categoria"
        className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar text-xs"
      >
        <button
          type="button"
          aria-pressed={activeCategory === 'ALL'}
          onClick={() => onCategoryChange('ALL')}
          className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:py-1 rounded-md font-medium whitespace-nowrap transition-all ${allButtonClass}`}
        >
          Todos
        </button>
        {categories.map((categoryOption) => {
          const isSelected = activeCategory === categoryOption.id;
          const pillClass = resolveCategoryPillClass(isSelected);

          return (
            <button
              key={categoryOption.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onCategoryChange(categoryOption.id)}
              className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:py-1 rounded-md font-medium whitespace-nowrap transition-all ${pillClass}`}
            >
              {categoryOption.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function resolveCategoryPillClass(isSelected) {
  if (isSelected) return 'bg-white text-neutral-950 shadow-sm';
  return 'text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]';
}

function resolveVisibleItemNoun(count) {
  if (count === 1) return 'item';
  return 'itens';
}
