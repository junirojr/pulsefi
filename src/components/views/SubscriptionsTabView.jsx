import { Plus, SearchX, Sparkles } from 'lucide-react';
import {
  resolveEmptyStateDescription,
  resolveEmptyStateTitle,
} from '../../domain/appHelpers';
import { SubscriptionFilters } from '../SubscriptionFilters';
import { SubscriptionRow } from '../SubscriptionRow';

export function SubscriptionsTabView({
  subscriptions,
  filteredSubscriptions,
  searchInputRef,
  searchQuery,
  onSearchChange,
  activeCategory,
  onCategoryChange,
  activeWorkspace,
  onResetWorkspace,
  allCategories,
  categoryMetaMap,
  usdRate,
  onOpenAuditModal,
  onMarkAsPaid,
  onEditSubscription,
  onDeleteSubscription,
  onOpenAddModal,
}) {
  if (subscriptions.length === 0) return null;

  const hasVisibleSubscriptions = filteredSubscriptions.length > 0;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-neutral-400">
          Gerencie seus planos recorrentes ou revise gastos desnecessários.
        </p>
        <button
          type="button"
          onClick={onOpenAuditModal}
          className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/25 text-xs font-medium transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          Faxina de Assinaturas
        </button>
      </div>

      <SubscriptionFilters
        searchInputRef={searchInputRef}
        searchQuery={searchQuery}
        onSearchChange={onSearchChange}
        activeCategory={activeCategory}
        onCategoryChange={onCategoryChange}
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
              onMarkAsPaid={onMarkAsPaid}
              onEdit={onEditSubscription}
              onDelete={onDeleteSubscription}
            />
          ))}
        </ul>
      )}

      {!hasVisibleSubscriptions && (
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
                onClick={onResetWorkspace}
                className="min-h-[36px] text-xs text-emerald-400 hover:text-emerald-300 underline font-medium"
              >
                Ver todos os workspaces
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAddModal}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-neutral-200 text-neutral-950 font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              Nova Assinatura
            </button>
          </div>
        </div>
      )}
    </>
  );
}
