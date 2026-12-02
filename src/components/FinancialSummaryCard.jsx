import React, { useState, useEffect } from 'react';
import { Calendar, TrendingUp, Target, AlertTriangle, Check } from 'lucide-react';
import { formatCurrency, formatRateBR } from '../domain/formatters';
import { calculateBudgetStatus } from '../domain/subscriptions';

/**
 * Primary financial summary section: Monthly Total, Annual Commitment,
 * Average Ticket, and Monthly Budget threshold progress.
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
  const [budgetDraft, setBudgetDraft] = useState(() =>
    formatInitialBudgetDraft(monthlyBudget)
  );

  useEffect(() => {
    setBudgetDraft(formatInitialBudgetDraft(monthlyBudget));
  }, [monthlyBudget]);

  const budgetStatus = calculateBudgetStatus(metrics.monthlyTotal, monthlyBudget);

  const handleSaveBudget = (formEvent) => {
    formEvent.preventDefault();
    const parsedBudget = parseFloat(String(budgetDraft).replace(',', '.'));
    const isClearedOrInvalid = isNaN(parsedBudget) || parsedBudget <= 0;

    if (isClearedOrInvalid) {
      onUpdateBudget(null);
      setIsEditingBudget(false);
      return;
    }

    onUpdateBudget(parsedBudget);
    setIsEditingBudget(false);
  };

  const barColorClass = resolveBudgetBarClass(budgetStatus);
  const statusTextClass = resolveBudgetTextClass(budgetStatus);
  const workspaceBadgeLabel = resolveWorkspaceStatusLabel(activeWorkspace);
  const subscriptionCountNoun = resolveSubscriptionNoun(metrics.count);
  const budgetToggleLabel = resolveBudgetActionLabel(
    isEditingBudget,
    budgetStatus.isConfigured,
    monthlyBudget
  );
  const remainingMessage = resolveBudgetRemainingLabel(budgetStatus);

  return (
    <section
      aria-labelledby="financial-summary-heading"
      className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-5 subtle-ring"
    >
      <div className="flex items-center justify-between pb-3.5 border-b border-white/[0.06]">
        <div>
          <h2
            id="financial-summary-heading"
            className="text-[11px] sm:text-xs font-medium uppercase sm:normal-case tracking-wider sm:tracking-normal text-neutral-400"
          >
            Total Mensal Projetado
          </h2>
          <div className="flex items-baseline gap-1 mt-1">
            <p className="text-2xl font-semibold tracking-tight text-white tabular-nums font-display">
              {formatCurrency(metrics.monthlyTotal)}
            </p>
            <span className="text-xs text-neutral-500">/mês</span>
          </div>
          {metrics.count === 0 && (
            <p className="text-[11px] text-neutral-500 mt-1 leading-relaxed max-w-[210px]">
              Soma todas as suas assinaturas mensais e anuais (já convertendo US$ → R$).
            </p>
          )}
        </div>
        <div className="text-right">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full sm:rounded text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            {workspaceBadgeLabel}
          </span>
          <p className="text-[11px] text-neutral-500 mt-1 tabular-nums">
            {metrics.count} {subscriptionCountNoun}
          </p>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:gap-4 pt-3.5">
        <div className="bg-neutral-950/50 sm:bg-transparent rounded-lg p-2.5 sm:p-0 border border-white/[0.04] sm:border-0">
          <dt className="text-[11px] text-neutral-500 flex items-center gap-1">
            <Calendar className="w-3 h-3 text-neutral-500 sm:hidden" aria-hidden="true" />
            Compromisso Anual
          </dt>
          <dd className="text-sm font-semibold text-neutral-200 tabular-nums mt-0.5">
            {formatCurrency(metrics.annualTotal)}
            <span className="block text-[10px] font-normal text-neutral-500 sm:hidden">
              12 meses projetados
            </span>
          </dd>
        </div>

        <div className="bg-neutral-950/50 sm:bg-transparent rounded-lg p-2.5 sm:p-0 border border-white/[0.04] sm:border-0">
          <dt className="text-[11px] text-neutral-500 flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-neutral-500 sm:hidden" aria-hidden="true" />
            Ticket Médio
          </dt>
          <dd className="text-sm font-semibold text-neutral-200 tabular-nums mt-0.5">
            {formatCurrency(metrics.average)}
            <span className="block text-[10px] font-normal text-neutral-500 sm:hidden">
              por serviço ativo
            </span>
          </dd>
        </div>
      </dl>

      <div className="mt-4 pt-3.5 border-t border-white/[0.06]">
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-neutral-400 flex items-center gap-1.5 font-medium">
            <Target className="w-3.5 h-3.5 text-neutral-400" aria-hidden="true" />
            Orçamento Mensal
          </span>
          <button
            type="button"
            onClick={() => setIsEditingBudget((previous) => !previous)}
            className="min-h-[32px] px-1 text-[11px] text-neutral-400 hover:text-white underline-offset-2 hover:underline transition-colors"
          >
            {budgetToggleLabel}
          </button>
        </div>

        {isEditingBudget && (
          <form onSubmit={handleSaveBudget} className="mt-2.5 flex items-center gap-1.5">
            <label htmlFor="monthly-budget-input" className="sr-only">
              Meta de orçamento mensal em reais
            </label>
            <div className="relative flex-1">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-neutral-500 font-mono">
                R$
              </span>
              <input
                id="monthly-budget-input"
                type="number"
                min="0"
                step="10"
                placeholder="Ex: 400 (0 para remover)"
                value={budgetDraft}
                onChange={(changeEvent) => setBudgetDraft(changeEvent.target.value)}
                autoFocus
                className="w-full min-h-[40px] bg-neutral-950 border border-white/15 rounded-lg py-1.5 pl-8 pr-2 text-xs font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
              />
            </div>
            <button
              type="submit"
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white text-neutral-950 text-xs font-medium hover:bg-neutral-200 transition-colors flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Salvar
            </button>
          </form>
        )}

        {!isEditingBudget && budgetStatus.isConfigured && (
          <div className="mt-2 space-y-1.5">
            <div
              role="progressbar"
              aria-valuenow={budgetStatus.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Uso do orçamento mensal"
              className="w-full h-1.5 bg-neutral-800 rounded-full overflow-hidden"
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
                style={{ width: `${budgetStatus.barPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <span className={`font-medium flex items-center gap-1 ${statusTextClass}`}>
                {budgetStatus.isOverBudget && (
                  <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                )}
                {remainingMessage}
              </span>
              <span className="font-mono text-neutral-400 tabular-nums">
                {budgetStatus.percent}%
              </span>
            </div>
          </div>
        )}

        {!isEditingBudget && !budgetStatus.isConfigured && (
          <p className="text-[11px] text-neutral-500 mt-1.5">
            Sem teto definido. Clique em &ldquo;Definir meta&rdquo; para acompanhar.
          </p>
        )}
      </div>

      {metrics.usdCount > 0 && (
        <div className="mt-3 pt-2.5 border-t border-white/[0.05] flex items-center justify-between text-[11px] text-neutral-400">
          <span>
            {metrics.usdCount} em dólar (US$ 1 = R$ {formatRateBR(usdRate)})
          </span>
          <button
            type="button"
            onClick={onAdjustRate}
            className="min-h-[32px] px-1 text-emerald-400 hover:text-emerald-300 font-medium"
          >
            Ajustar
          </button>
        </div>
      )}
    </section>
  );
}

function formatInitialBudgetDraft(monthlyBudget) {
  if (!monthlyBudget) return '';
  return String(monthlyBudget);
}

function resolveBudgetBarClass(budgetStatus) {
  if (budgetStatus.isOverBudget) return 'bg-rose-500';
  if (budgetStatus.isNearLimit) return 'bg-amber-400';
  return 'bg-emerald-400';
}

function resolveBudgetTextClass(budgetStatus) {
  if (budgetStatus.isOverBudget) return 'text-rose-400';
  if (budgetStatus.isNearLimit) return 'text-amber-400';
  return 'text-emerald-400';
}

function resolveWorkspaceStatusLabel(activeWorkspace) {
  if (activeWorkspace === 'ALL') return 'Ativo';
  return activeWorkspace;
}

function resolveSubscriptionNoun(count) {
  if (count === 1) return 'assinatura';
  return 'assinaturas';
}

function resolveBudgetActionLabel(isEditingBudget, isConfigured, monthlyBudget) {
  if (isEditingBudget) return 'Cancelar';
  if (isConfigured) return `Teto: ${formatCurrency(monthlyBudget)}`;
  return 'Definir meta';
}

function resolveBudgetRemainingLabel(budgetStatus) {
  if (budgetStatus.isOverBudget) {
    return `Excedido em ${formatCurrency(Math.abs(budgetStatus.remaining))}`;
  }
  return `Restam ${formatCurrency(budgetStatus.remaining)}`;
}
