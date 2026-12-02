import React from 'react';
import { Search, X } from 'lucide-react';
import { CATEGORIES } from '../domain/constants';

/**
 * Barra de busca textual e filtro segmentado por categoria.
 */
export function SubscriptionFilters({
  searchInputRef,
  searchQuery,
  onSearchChange,
  activeCategory,
  onCategoryChange,
  visibleCount,
}) {
  return (
    <div className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-3 subtle-ring space-y-3">
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none" />
          <input
            ref={searchInputRef}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filtrar por serviço, categoria, workspace ou cartão..."
            type="text"
            className="w-full bg-neutral-950 border border-white/[0.08] rounded-lg py-1.5 pl-8 pr-7 text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-neutral-400 transition-all font-sans"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange('')}
              aria-label="Limpar busca"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 text-xs text-neutral-400 px-1">
          <span className="text-[11px] text-neutral-500">
            Ordenado por vencimento • Exibindo:
          </span>
          <span className="font-medium text-neutral-300 tabular-nums">
            {visibleCount} {visibleCount === 1 ? 'item' : 'itens'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1 overflow-x-auto pb-0.5 no-scrollbar text-xs">
        <button
          onClick={() => onCategoryChange('ALL')}
          className={`px-3 py-1 rounded-md font-medium whitespace-nowrap transition-all ${
            activeCategory === 'ALL'
              ? 'bg-white text-neutral-950 shadow-sm'
              : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]'
          }`}
        >
          Todos
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => onCategoryChange(cat.id)}
            className={`px-3 py-1 rounded-md font-medium whitespace-nowrap transition-all ${
              activeCategory === cat.id
                ? 'bg-white text-neutral-950 shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>
    </div>
  );
}
