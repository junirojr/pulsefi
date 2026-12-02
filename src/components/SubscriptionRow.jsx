import React from 'react';
import { CheckCircle2, Edit3, Trash2 } from 'lucide-react';
import { CATEGORY_META } from '../domain/constants';
import { formatCurrency, formatShortDate } from '../domain/formatters';
import { getDaysUntil, getMonthlyEquivalentBRL } from '../domain/subscriptions';
import { CategoryIcon } from './CategoryIcon';

function DueStatusBadge({ dueDate, daysUntil }) {
  if (daysUntil < 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-[11px] font-medium text-rose-400">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
        Vencida há {Math.abs(daysUntil)}d
      </span>
    );
  }

  if (daysUntil <= 7) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/25 text-[11px] font-medium text-amber-400">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
        {daysUntil === 0 ? 'Vence hoje' : `Vence em ${daysUntil}d`}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.04] text-[11px] text-neutral-400">
      <span className="w-1.5 h-1.5 rounded-full bg-neutral-500" />
      {formatShortDate(dueDate)}
    </span>
  );
}

/**
 * Linha individual de assinatura na listagem responsiva.
 */
export function SubscriptionRow({
  subscription,
  usdRate,
  onMarkAsPaid,
  onEdit,
  onDelete,
}) {
  const daysUntil = getDaysUntil(subscription.dueDate);
  const isUpcoming = daysUntil >= 0 && daysUntil <= 7;
  const isOverdue = daysUntil < 0;
  const meta = CATEGORY_META[subscription.category] || CATEGORY_META['Outros'];
  const monthlyBrlEq = getMonthlyEquivalentBRL(subscription, usdRate);
  const showEquivalent =
    subscription.currency === 'USD' || subscription.cycle === 'annual';

  const borderClass = isUpcoming
    ? 'border-amber-500/30 hover:border-amber-500/50'
    : isOverdue
    ? 'border-rose-500/30 hover:border-rose-500/50'
    : 'border-white/[0.06] hover:border-white/[0.12]';

  return (
    <div
      className={`group bg-neutral-900/60 hover:bg-neutral-900 border rounded-xl px-4 py-3.5 transition-all duration-150 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${borderClass}`}
    >
      {/* Left: Identity, Workspace & Category */}
      <div className="flex items-start sm:items-center justify-between gap-3 min-w-0">
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg bg-neutral-800/80 border border-white/5 flex items-center justify-center flex-shrink-0"
            style={{ color: meta.color }}
          >
            <CategoryIcon category={subscription.category} className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-semibold text-white tracking-tight truncate">
                {subscription.name}
              </span>
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/[0.06] text-neutral-300 uppercase">
                {subscription.cycle === 'annual' ? 'Anual' : 'Mensal'}
              </span>
              <span
                className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${
                  subscription.workspace === 'Trabalho'
                    ? 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20'
                    : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                }`}
              >
                {subscription.workspace}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-neutral-500">
              <span className="truncate">{subscription.category}</span>
              <span>•</span>
              <span className="text-neutral-400 truncate">
                {subscription.cardMeta || 'Renovação automática'}
              </span>
            </div>
          </div>
        </div>

        {/* Mobile Only Price */}
        <div className="flex flex-col items-end shrink-0 sm:hidden">
          <div className="text-xs font-semibold font-mono text-white tabular-nums">
            {formatCurrency(subscription.price, subscription.currency)}
          </div>
          <span className="text-[10px] text-neutral-400 font-mono">
            {showEquivalent ? `≈ ${formatCurrency(monthlyBrlEq)}/mês` : '/mês'}
          </span>
        </div>
      </div>

      {/* Right: Value, Due Date & Actions */}
      <div className="flex items-center justify-between sm:justify-end gap-3.5 pt-2 sm:pt-0 border-t border-white/[0.05] sm:border-t-0">
        <div className="hidden sm:block text-right">
          <div className="text-xs font-semibold font-mono text-white tabular-nums">
            {formatCurrency(subscription.price, subscription.currency)}
            <span className="text-[10px] font-normal text-neutral-400 font-sans">
              /{subscription.cycle === 'annual' ? 'ano' : 'mês'}
            </span>
          </div>
          {showEquivalent && (
            <div className="mt-0.5">
              <span className="text-[10px] font-mono text-neutral-500">
                ≈ {formatCurrency(monthlyBrlEq)}/mês
              </span>
            </div>
          )}
        </div>

        <div className="sm:w-28 sm:text-right">
          <DueStatusBadge dueDate={subscription.dueDate} daysUntil={daysUntil} />
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => onMarkAsPaid(subscription)}
            className="px-2 py-1 sm:p-1.5 rounded-md bg-emerald-500/10 sm:bg-transparent text-emerald-400 sm:text-neutral-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors flex items-center gap-1 text-[11px]"
            title="Marcar como paga (avança 1 ciclo)"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span className="sm:hidden">Pagar</span>
          </button>
          <button
            onClick={() => onEdit(subscription)}
            className="px-2 py-1 sm:p-1.5 rounded-md bg-neutral-800/70 sm:bg-transparent text-neutral-300 sm:text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors flex items-center gap-1 text-[11px]"
            title="Editar"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span className="sm:hidden">Editar</span>
          </button>
          <button
            onClick={() => onDelete(subscription)}
            className="p-1.5 rounded-md bg-neutral-800/70 sm:bg-transparent text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 transition-colors"
            title="Excluir"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
