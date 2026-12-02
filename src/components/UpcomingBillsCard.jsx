import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { CATEGORY_META } from '../domain/constants';
import { formatCurrency } from '../domain/formatters';
import { CategoryIcon } from './CategoryIcon';

/**
 * Card de alerta para assinaturas que vencem nos próximos 7 dias,
 * com ação rápida para marcar a cobrança como paga.
 */
export function UpcomingBillsCard({ upcoming, onMarkAsPaid }) {
  const hasUpcoming = upcoming.length > 0;

  return (
    <div className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 subtle-ring">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            {hasUpcoming && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-60" />
            )}
            <span
              className={`relative inline-flex rounded-full h-2 w-2 ${
                hasUpcoming ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
            />
          </span>
          <span className="text-xs font-medium text-neutral-200">
            Cobranças em 7 dias
          </span>
        </div>
        <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
          {upcoming.length}{' '}
          <span className="hidden xs:inline">
            {upcoming.length === 1 ? 'pendente' : 'pendentes'}
          </span>
        </span>
      </div>

      <div className="mt-3 pt-2.5 border-t border-white/[0.05]">
        {hasUpcoming ? (
          <div className="space-y-2">
            {upcoming.map((sub) => {
              const meta = CATEGORY_META[sub.category] || CATEGORY_META['Outros'];
              return (
                <div
                  key={sub.id}
                  className="flex items-center justify-between p-2 rounded-lg bg-neutral-950/70 border border-white/[0.04] hover:border-white/[0.08] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-7 h-7 rounded-md bg-neutral-800/90 flex items-center justify-center shrink-0"
                      style={{ color: meta.color }}
                    >
                      <CategoryIcon category={sub.category} className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-neutral-200 truncate">
                        {sub.name}
                      </p>
                      <p className="text-[10px] text-neutral-500 truncate">
                        {sub.cardMeta || 'Renovação automática'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 pl-2">
                    <div className="text-right">
                      <p className="text-xs font-mono font-medium text-white tabular-nums">
                        {formatCurrency(sub.brlPrice)}
                      </p>
                      <p className="text-[10px] font-medium text-amber-400">
                        {sub.daysDiff === 0
                          ? 'Vence hoje'
                          : `em ${sub.daysDiff} dias`}
                      </p>
                    </div>
                    <button
                      onClick={() => onMarkAsPaid(sub)}
                      title="Marcar como paga (avança para o próximo ciclo)"
                      className="p-1.5 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-neutral-400 leading-relaxed font-normal">
            Nenhum débito programado para os próximos 7 dias.
          </p>
        )}
      </div>
    </div>
  );
}
