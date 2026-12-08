import React, { useState } from 'react';
import {
  CreditCard,
  Plus,
  Edit2,
  Trash2,
  CalendarClock,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import { formatCurrency } from '../domain/formatters';

/**
 * Displays registered credit cards with current statement cycle usage,
 * available limit, closing/due dates, installment purchases, and quick actions.
 */
export function CreditCardsPanel({
  cards,
  overview,
  selectedMonth,
  onAddCard,
  onEditCard,
  onDeleteCard,
  onAddCardInstallment,
  onDeleteCardInstallment,
}) {
  const [installmentCardId, setInstallmentCardId] = useState(null);
  const [purchaseDesc, setPurchaseDesc] = useState('');
  const [purchaseTotal, setPurchaseTotal] = useState('');
  const [purchaseCount, setPurchaseCount] = useState('6');

  const handleInstallmentSubmit = (event, cardId) => {
    event.preventDefault();
    const parsedTotal = parseFloat(String(purchaseTotal).replace(',', '.'));
    if (!purchaseDesc.trim() || !Number.isFinite(parsedTotal) || parsedTotal <= 0) {
      return;
    }
    if (onAddCardInstallment) {
      onAddCardInstallment({
        cardId,
        description: purchaseDesc.trim(),
        totalAmount: parsedTotal,
        installmentsCount: Number(purchaseCount) || 2,
        firstBillingMonth: selectedMonth,
      });
    }
    setPurchaseDesc('');
    setPurchaseTotal('');
    setPurchaseCount('6');
    setInstallmentCardId(null);
  };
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
                    {summary?.subscriptionsCount || 0} assinaturas •{' '}
                    {summary?.installmentsCount || 0} parceladas
                  </span>
                </div>

                {summary?.activeInstallments?.length > 0 && (
                  <div className="pt-2 border-t border-white/[0.05] space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 flex items-center gap-1">
                      <Layers className="w-3 h-3" aria-hidden="true" />
                      Parcelas nesta fatura
                    </p>
                    {summary.activeInstallments.map((slice) => (
                      <div
                        key={slice.purchaseId}
                        className="flex items-center justify-between gap-2 text-[11px] bg-neutral-950/50 px-2.5 py-1.5 rounded-md"
                      >
                        <span className="text-neutral-200 truncate">
                          {slice.description}{' '}
                          <span className="text-neutral-500">
                            ({slice.installmentNumber}/{slice.installmentsCount})
                          </span>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="font-mono text-amber-300">
                            {formatCurrency(slice.amount)}
                          </span>
                          {onDeleteCardInstallment && (
                            <button
                              type="button"
                              onClick={() => onDeleteCardInstallment(slice.purchaseId)}
                              aria-label={`Remover parcelamento ${slice.description}`}
                              className="p-0.5 text-neutral-500 hover:text-rose-400"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {onAddCardInstallment && (
                  <div className="pt-2 border-t border-white/[0.05]">
                    {installmentCardId !== card.id && (
                      <button
                        type="button"
                        onClick={() => setInstallmentCardId(card.id)}
                        className="text-[11px] text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 font-medium"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                        Adicionar compra parcelada neste cartão
                      </button>
                    )}

                    {installmentCardId === card.id && (
                      <form
                        onSubmit={(event) => handleInstallmentSubmit(event, card.id)}
                        className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-1"
                      >
                        <input
                          type="text"
                          required
                          value={purchaseDesc}
                          onChange={(event) => setPurchaseDesc(event.target.value)}
                          placeholder="Descrição (ex: Notebook)"
                          className="sm:col-span-2 bg-neutral-950 border border-white/10 rounded-md px-2 py-1 text-xs text-white"
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="1"
                          required
                          value={purchaseTotal}
                          onChange={(event) => setPurchaseTotal(event.target.value)}
                          placeholder="Valor total"
                          className="bg-neutral-950 border border-white/10 rounded-md px-2 py-1 text-xs text-white font-mono"
                        />
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="2"
                            max="48"
                            required
                            value={purchaseCount}
                            onChange={(event) => setPurchaseCount(event.target.value)}
                            title="Número de parcelas"
                            className="w-14 bg-neutral-950 border border-white/10 rounded-md px-2 py-1 text-xs text-white font-mono"
                          />
                          <button
                            type="submit"
                            className="flex-1 py-1 px-2 rounded-md bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs"
                          >
                            OK
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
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
