import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { CATEGORY_META } from '../domain/constants';
import { formatCurrency } from '../domain/formatters';
import { CategoryIcon } from './CategoryIcon';

/**
 * Displays subscriptions due within the next 7 days with one-tap "Mark as Paid".
 */
export function UpcomingBillsCard({ upcoming, onMarkAsPaid }) {
  const hasUpcoming = upcoming.length > 0;
  const indicatorDotClass = resolveIndicatorDotClass(hasUpcoming);
  const pendingNoun = resolvePendingNoun(upcoming.length);

  return (
    <section
      aria-labelledby="upcoming-bills-heading"
      className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 subtle-ring"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2" aria-hidden="true">
            {hasUpcoming && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-60" />
            )}
            <span className={`relative inline-flex rounded-full h-2 w-2 ${indicatorDotClass}`} />
          </span>
          <h2 id="upcoming-bills-heading" className="text-xs font-medium text-neutral-200">
            Cobranças em 7 dias
          </h2>
        </div>
        <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
          {upcoming.length}{' '}
          <span className="hidden xs:inline">{pendingNoun}</span>
        </span>
      </div>

      <div className="mt-3 pt-2.5 border-t border-white/[0.05]">
        {hasUpcoming && (
          <ul className="space-y-2" role="list">
            {upcoming.map((dueSubscription) => {
              const categoryMeta =
                CATEGORY_META[dueSubscription.category] || CATEGORY_META['Outros'];
              const dueLabel = resolveUpcomingDaysLabel(dueSubscription.daysDiff);

              return (
                <li
                  key={dueSubscription.id}
                  className="flex items-center justify-between p-2 rounded-lg bg-neutral-950/70 border border-white/[0.04] hover:border-white/[0.08] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-7 h-7 rounded-md bg-neutral-800/90 flex items-center justify-center shrink-0"
                      style={{ color: categoryMeta.color }}
                    >
                      <CategoryIcon
                        category={dueSubscription.category}
                        className="w-3.5 h-3.5"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-neutral-200 truncate">
                        {dueSubscription.name}
                      </p>
                      <p className="text-[10px] text-neutral-500 truncate">
                        {dueSubscription.cardMeta || 'Renovação automática'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 pl-2">
                    <div className="text-right">
                      <p className="text-xs font-mono font-medium text-white tabular-nums">
                        {formatCurrency(dueSubscription.brlPrice)}
                      </p>
                      <p className="text-[10px] font-medium text-amber-400">
                        {dueLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onMarkAsPaid(dueSubscription)}
                      aria-label={`Marcar ${dueSubscription.name} como paga`}
                      title="Marcar como paga (avança para o próximo ciclo)"
                      className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 p-1.5 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 flex items-center justify-center transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {!hasUpcoming && (
          <p className="text-xs text-neutral-400 leading-relaxed font-normal">
            Quando um plano estiver perto de vencer, ele aparece aqui para evitar surpresas no cartão.
          </p>
        )}
      </div>
    </section>
  );
}

function resolveIndicatorDotClass(hasUpcoming) {
  if (hasUpcoming) return 'bg-amber-500';
  return 'bg-emerald-500';
}

function resolvePendingNoun(count) {
  if (count === 1) return 'pendente';
  return 'pendentes';
}

function resolveUpcomingDaysLabel(daysDiff) {
  if (daysDiff === 0) return 'Vence hoje';
  return `em ${daysDiff} dias`;
}
