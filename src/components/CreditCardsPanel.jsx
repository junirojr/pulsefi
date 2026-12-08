import React from 'react';
import {
  CreditCard,
  Plus,
  Edit2,
  Trash2,
  CalendarClock,
  AlertTriangle,
} from 'lucide-react';
import { formatCurrency } from '../domain/formatters';

/**
 * Displays registered credit cards with current statement cycle usage,
 * available limit, closing/due dates, and quick edit/delete actions.
 */
export function CreditCardsPanel({
  cards,
  overview,
  selectedMonth,
  onAddCard,
  onEditCard,
  onDeleteCard,
}) {
  return (
    <div className="space-y-4">
      <div className="bg-neutral-900/60 border border-white/[0.06] rounded-xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-violet-400" aria-hidden="true" />
              Cartões de Crédito
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Fatura consolidada do ciclo de {selectedMonth} (extrato + assinaturas).
            </p>
          </div>
          <button
            type="button"
            onClick={onAddCard}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Novo Cartão
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
          <div className="bg-neutral-950/60 border border-white/[0.05] rounded-lg p-3">
            <p className="text-[11px] text-neutral-500">Limite Total</p>
            <p className="text-base font-semibold text-white font-mono tabular-nums mt-0.5">
              {formatCurrency(overview.totalLimit)}
            </p>
          </div>
          <div className="bg-neutral-950/60 border border-white/[0.05] rounded-lg p-3">
            <p className="text-[11px] text-neutral-500">Fatura Atual (Total)</p>
            <p className="text-base font-semibold text-amber-400 font-mono tabular-nums mt-0.5">
              {formatCurrency(overview.totalUsed)}
            </p>
          </div>
          <div className="bg-neutral-950/60 border border-white/[0.05] rounded-lg p-3">
            <p className="text-[11px] text-neutral-500">Limite Disponível</p>
            <p className="text-base font-semibold text-emerald-400 font-mono tabular-nums mt-0.5">
              {formatCurrency(overview.totalAvailable)}
            </p>
          </div>
        </div>
      </div>

      {cards.length === 0 && (
        <div className="text-center py-12 px-4 bg-neutral-900/40 rounded-xl border border-dashed border-white/10">
          <CreditCard
            className="w-8 h-8 text-neutral-500 mx-auto mb-3"
            aria-hidden="true"
          />
          <h4 className="text-sm font-medium text-neutral-200">
            Nenhum cartão cadastrado
          </h4>
          <p className="text-xs text-neutral-500 mt-1 max-w-sm mx-auto">
            Cadastre seus cartões com limite, dia de fechamento e vencimento para acompanhar a fatura automaticamente.
          </p>
          <button
            type="button"
            onClick={onAddCard}
            className="mt-4 min-h-[38px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Adicionar primeiro cartão
          </button>
        </div>
      )}

      {cards.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cards.map((card) => {
            const summary = overview.summariesById.get(card.id);
            const used = summary?.currentInvoice || 0;
            const available = summary?.availableLimit || card.creditLimit;
            const percent = summary?.utilizationPercent || 0;
            const clampedBar = Math.min(100, Math.max(0, percent));
            const barClass = resolveProgressBarClass(summary?.status);

            return (
              <div
                key={card.id}
                className="bg-neutral-900/70 border border-white/[0.07] rounded-xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-8 rounded-full shrink-0"
                      style={{ backgroundColor: card.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-white truncate">
                        {card.name}
                      </h4>
                      <p className="text-[11px] text-neutral-400">
                        {card.brand}
                        {card.lastFour && ` •• ${card.lastFour}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditCard(card)}
                      aria-label={`Editar cartão ${card.name}`}
                      className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCard(card.id)}
                      aria-label={`Remover cartão ${card.name}`}
                      className="p-2 rounded-lg text-neutral-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-400">Fatura do ciclo</span>
                    <span className="font-mono font-semibold text-white tabular-nums">
                      {formatCurrency(used)} / {formatCurrency(card.creditLimit)}
                    </span>
                  </div>
                  <div className="h-2 bg-neutral-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${barClass}`}
                      style={{ width: `${clampedBar}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-neutral-400">
                    <span>
                      Disponível:{' '}
                      <strong className="text-emerald-400 font-mono">
                        {formatCurrency(available)}
                      </strong>
                    </span>
                    <span className="font-mono">{percent.toFixed(1)}%</span>
                  </div>
                </div>

                {summary?.status === 'danger' && (
                  <div className="flex items-center gap-1.5 text-[11px] text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-2.5 py-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    Uso acima de 90% do limite configurado.
                  </div>
                )}

                <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
                  <span className="inline-flex items-center gap-1">
                    <CalendarClock className="w-3.5 h-3.5 text-neutral-500" aria-hidden="true" />
                    Fecha dia <strong className="text-neutral-200">{card.closingDay}</strong> •
                    Vence dia <strong className="text-neutral-200">{card.dueDay}</strong>
                  </span>
                  <span>
                    {summary?.ledgerMatchCount || 0} lançamentos •{' '}
                    {summary?.subscriptionsCount || 0} assinaturas
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function resolveProgressBarClass(status) {
  if (status === 'danger') return 'bg-rose-500';
  if (status === 'warning') return 'bg-amber-400';
  return 'bg-emerald-500';
}
