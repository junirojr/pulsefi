import React, { useState, useEffect } from 'react';
import { Calendar, TrendingUp, Target, AlertTriangle, Check } from 'lucide-react';
import { formatCurrency, formatRateBR } from '../domain/formatters';
import { calculateBudgetStatus } from '../domain/subscriptions';

/**
 * Card principal de KPIs: Total Mensal Projetado, Compromisso Anual,
 * Ticket Médio e barra de progresso da Meta de Orçamento Mensal.
 */
export function FinancialSummaryCard({
  metrics,
  activeWorkspace,
  usdRate,
  monthlyBudget,
  onUpdateBudget,
  onAdjustRate,
}) {
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(
    monthlyBudget ? String(monthlyBudget) : ''
  );

  useEffect(() => {
    setBudgetDraft(monthlyBudget ? String(monthlyBudget) : '');
  }, [monthlyBudget]);

  const budgetStatus = calculateBudgetStatus(metrics.monthlyTotal, monthlyBudget);

  const handleSaveBudget = (event) => {
    event.preventDefault();
    const parsed = parseFloat(String(budgetDraft).replace(',', '.'));
    if (isNaN(parsed) || parsed <= 0) {
      onUpdateBudget(null);
    } else {
      onUpdateBudget(parsed);
    }
    setIsEditingBudget(false);
  };

  const barColorClass = budgetStatus.isOverBudget
    ? 'bg-rose-500'
    : budgetStatus.isNearLimit
    ? 'bg-amber-400'
    : 'bg-emerald-400';

  const badgeClass = budgetStatus.isOverBudget
    ? 'text-rose-400'
    : budgetStatus.isNearLimit
    ? 'text-amber-400'
    : 'text-emerald-400';

  return (
    <div className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-5 subtle-ring">
      {/* Header KPI */}
      <div className="flex items-center justify-between pb-3.5 border-b border-white/[0.06]">
        <div>
          <p className="text-[11px] sm:text-xs font-medium uppercase sm:normal-case tracking-wider sm:tracking-normal text-neutral-400">
            Total Mensal Projetado
          </p>
          <div className="flex items-baseline gap-1 mt-1">
            <h2 className="text-2xl font-semibold tracking-tight text-white tabular-nums font-display">
              {formatCurrency(metrics.monthlyTotal)}
            </h2>
            <span className="text-xs text-neutral-500">/mês</span>
          </div>
        </div>
        <div className="text-right">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full sm:rounded text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            {activeWorkspace === 'ALL' ? 'Ativo' : activeWorkspace}
          </span>
          <p className="text-[11px] text-neutral-500 mt-1 tabular-nums">
            {metrics.count}{' '}
            {metrics.count === 1 ? 'assinatura' : 'assinaturas'}
          </p>
        </div>
      </div>

      {/* Sub-KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 pt-3.5">
        <div className="bg-neutral-950/50 sm:bg-transparent rounded-lg p-2.5 sm:p-0 border border-white/[0.04] sm:border-0">
          <span className="text-[11px] text-neutral-500 flex items-center gap-1">
            <Calendar className="w-3 h-3 text-neutral-500 sm:hidden" />
            Compromisso Anual
          </span>
          <span className="text-sm font-semibold text-neutral-200 tabular-nums mt-0.5 block">
            {formatCurrency(metrics.annualTotal)}
          </span>
          <span className="text-[10px] text-neutral-500 sm:hidden">
            12 meses projetados
          </span>
        </div>

        <div className="bg-neutral-950/50 sm:bg-transparent rounded-lg p-2.5 sm:p-0 border border-white/[0.04] sm:border-0">
          <span className="text-[11px] text-neutral-500 flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-neutral-500 sm:hidden" />
            Ticket Médio
          </span>
          <span className="text-sm font-semibold text-neutral-200 tabular-nums mt-0.5 block">
            {formatCurrency(metrics.average)}
          </span>
          <span className="text-[10px] text-neutral-500 sm:hidden">
            por serviço ativo
          </span>
        </div>
      </div>

      {/* Meta de Orçamento Mensal */}
      <div className="mt-4 pt-3.5 border-t border-white/[0.06]">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-neutral-400 flex items-center gap-1.5 font-medium">
            <Target className="w-3.5 h-3.5 text-neutral-400" />
            Orçamento Mensal
          </span>
          <button
            type="button"
            onClick={() => setIsEditingBudget((prev) => !prev)}
            className="text-[11px] text-neutral-400 hover:text-white underline-offset-2 hover:underline transition-colors"
          >
            {isEditingBudget
              ? 'Cancelar'
              : budgetStatus.isConfigured
              ? `Teto: ${formatCurrency(monthlyBudget)}`
              : 'Definir meta'}
          </button>
        </div>

        {isEditingBudget ? (
          <form onSubmit={handleSaveBudget} className="mt-2.5 flex items-center gap-1.5">
            <div className="relative flex-1">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-neutral-500 font-mono">
                R$
              </span>
              <input
                type="number"
                min="0"
                step="10"
                placeholder="Ex: 400 (0 para remover)"
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                autoFocus
                className="w-full bg-neutral-950 border border-white/15 rounded-lg py-1.5 pl-8 pr-2 text-xs font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
              />
            </div>
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg bg-white text-neutral-950 text-xs font-medium hover:bg-neutral-200 transition-colors flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              Salvar
            </button>
          </form>
        ) : budgetStatus.isConfigured ? (
          <div className="mt-2 space-y-1.5">
            <div className="w-full h-1.5 bg-neutral-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
                style={{ width: `${budgetStatus.barPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className={`font-medium flex items-center gap-1 ${badgeClass}`}>
                {budgetStatus.isOverBudget && (
                  <AlertTriangle className="w-3 h-3" />
                )}
                {budgetStatus.isOverBudget
                  ? `Excedido em ${formatCurrency(Math.abs(budgetStatus.remaining))}`
                  : `Restam ${formatCurrency(budgetStatus.remaining)}`}
              </span>
              <span className="font-mono text-neutral-400 tabular-nums">
                {budgetStatus.percent}%
              </span>
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-neutral-500 mt-1.5">
            Sem teto definido. Clique em &ldquo;Definir meta&rdquo; para acompanhar.
          </p>
        )}
      </div>

      {/* USD Rate Notice */}
      {metrics.usdCount > 0 && (
        <div className="mt-3 pt-2.5 border-t border-white/[0.05] flex items-center justify-between text-[11px] text-neutral-400">
          <span>
            {metrics.usdCount} em dólar (US$ 1 = R$ {formatRateBR(usdRate)})
          </span>
          <button
            onClick={onAdjustRate}
            className="text-emerald-400 hover:text-emerald-300 font-medium"
          >
            Ajustar
          </button>
        </div>
      )}
    </div>
  );
}
