import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Wallet,
  Plus,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  ArrowUpCircle,
  ArrowDownCircle,
} from 'lucide-react';
import { parseMonthKey } from '../domain/monthlyCashflow';
import { formatCurrency } from '../domain/formatters';

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

/**
 * Protagonist Wave 1 KPI card: Projected Monthly Surplus ("Sobra Prevista")
 * with month switcher and zero-friction Progressive Disclosure CTA when empty.
 */
export function ProjectedSurplusCard({
  selectedMonth,
  surplusSummary,
  goalsPlannedContribution = 0,
  onStepMonth,
  onOpenAddIncome,
  onOpenAddBill,
  onOpenCashflowTab,
}) {
  const [year, monthNumber] = parseMonthKey(selectedMonth);
  const monthLabel = `${MONTH_NAMES[monthNumber - 1]} ${year}`;
  const hasCashflowData =
    surplusSummary.incomeCount > 0 ||
    surplusSummary.billCount > 0 ||
    (surplusSummary.debtInstallmentCount || 0) > 0 ||
    surplusSummary.unlinkedExpenses > 0 ||
    surplusSummary.unlinkedIncomes > 0;

  if (!hasCashflowData) {
    return (
      <section
        aria-labelledby="surplus-cta-heading"
        className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 subtle-ring flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
            <Wallet className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="surplus-cta-heading"
              className="text-xs font-semibold text-white"
            >
              Quer ver sua Sobra Prevista de {monthLabel}?
            </h2>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Informe sua renda mensal prevista e contas fixas para saber quanto vai sobrar no mês.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 bg-neutral-950 p-1 rounded-lg border border-white/[0.08]">
            <button
              type="button"
              onClick={() => onStepMonth(-1)}
              aria-label="Mês anterior"
              className="min-h-[30px] min-w-[30px] rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="px-2 text-xs font-semibold text-white min-w-[112px] text-center">
              {monthLabel}
            </span>
            <button
              type="button"
              onClick={() => onStepMonth(1)}
              aria-label="Próximo mês"
              className="min-h-[30px] min-w-[30px] rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            onClick={onOpenAddIncome}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-neutral-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-all"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
            Informar renda
          </button>
          <button
            type="button"
            onClick={onOpenAddBill}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-neutral-200 hover:text-white font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Conta a pagar
          </button>
        </div>
      </section>
    );
  }

  const toneStyle = resolveSurplusToneStyle(surplusSummary.surplusTone);
  const statusLabel = resolveSurplusStatusLabel(surplusSummary.surplusTone);
  const formattedSurplus = formatSignedSurplus(surplusSummary.projectedSurplus);

  return (
    <section
      aria-labelledby="projected-surplus-heading"
      className={`bg-neutral-900/75 border rounded-xl p-5 subtle-ring space-y-4 ${toneStyle.borderClass}`}
    >
      {/* Header + Month Selector + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-neutral-950 p-1 rounded-lg border border-white/[0.08]">
            <button
              type="button"
              onClick={() => onStepMonth(-1)}
              aria-label="Mês anterior"
              className="min-h-[32px] min-w-[32px] rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <span className="px-2 text-xs font-semibold text-white min-w-[116px] text-center">
              {monthLabel}
            </span>
            <button
              type="button"
              onClick={() => onStepMonth(1)}
              aria-label="Próximo mês"
              className="min-h-[32px] min-w-[32px] rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenAddIncome}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
            Receita
          </button>
          <button
            type="button"
            onClick={onOpenAddBill}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-300 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
            Conta
          </button>
          <button
            type="button"
            onClick={onOpenCashflowTab}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-neutral-300 hover:text-white text-[11px] font-medium transition-colors"
          >
            Gerenciar mês
          </button>
        </div>
      </div>

      {/* Protagonist Surplus Number */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-white/[0.06]">
        <div>
          <h2
            id="projected-surplus-heading"
            className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400"
          >
            Sobra Prevista do Mês
          </h2>
          <div className="flex items-baseline gap-2.5 mt-1 flex-wrap">
            <p
              className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight ${toneStyle.valueClass}`}
            >
              {formattedSurplus}
            </p>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border ${toneStyle.badgeClass}`}
            >
              <SurplusToneIcon tone={surplusSummary.surplusTone} />
              <span>{statusLabel}</span>
              {surplusSummary.marginPercent !== null && (
                <span className="font-mono">({surplusSummary.marginPercent}%)</span>
              )}
            </span>
          </div>
          {goalsPlannedContribution > 0 && (
            <p className="text-[11px] text-neutral-400 font-mono mt-1">
              Após metas ({formatCurrency(goalsPlannedContribution)}/mês):{' '}
              <strong className="text-neutral-200">
                {formatSignedSurplus(
                  surplusSummary.projectedSurplus - goalsPlannedContribution
                )}
              </strong>
            </p>
          )}
        </div>

        {surplusSummary.overdueCount > 0 && (
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-[11px] font-medium text-rose-300 self-start sm:self-end">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {surplusSummary.overdueCount}{' '}
              {resolveOverdueNoun(surplusSummary.overdueCount)}
            </span>
          </div>
        )}
      </div>

      {/* 3-Part Breakdown: Incomes, Subscriptions, Payable Bills */}
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06] space-y-1">
          <dt className="text-[11px] text-neutral-400 flex items-center gap-1.5">
            <ArrowUpCircle className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            Receitas Previstas
          </dt>
          <dd className="text-sm font-semibold font-mono text-white tabular-nums">
            {formatCurrency(surplusSummary.totalExpectedIncome)}
          </dd>
          <p className="text-[10px] text-neutral-500 font-mono">
            Recebido: {formatCurrency(surplusSummary.receivedIncome)} • A receber:{' '}
            {formatCurrency(surplusSummary.pendingIncome)}
          </p>
        </div>

        <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06] space-y-1">
          <dt className="text-[11px] text-neutral-400 flex items-center gap-1.5">
            <ArrowDownCircle className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            Assinaturas no Mês
          </dt>
          <dd className="text-sm font-semibold font-mono text-white tabular-nums">
            {formatCurrency(surplusSummary.totalActiveSubscriptions)}
          </dd>
          <p className="text-[10px] text-neutral-500">
            {surplusSummary.subscriptionCount}{' '}
            {resolveSubscriptionMonthNoun(surplusSummary.subscriptionCount)}
          </p>
        </div>

        <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06] space-y-1">
          <dt className="text-[11px] text-neutral-400 flex items-center gap-1.5">
            <ArrowDownCircle className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
            Contas, Parcelas &amp; Avulsos
          </dt>
          <dd className="text-sm font-semibold font-mono text-white tabular-nums">
            {formatCurrency(
              surplusSummary.totalPayableBills +
                (surplusSummary.totalDebtInstallments || 0) +
                (surplusSummary.unlinkedExpenses || 0)
            )}
          </dd>
          <p className="text-[10px] text-neutral-500 font-mono">
            Pago: {formatCurrency(surplusSummary.paidBills)} • A pagar:{' '}
            {formatCurrency(surplusSummary.pendingBills)}
            {formatOptionalInstallmentsSuffix(surplusSummary.totalDebtInstallments)}
            {formatOptionalUnlinkedSuffix(surplusSummary.unlinkedExpenses)}
          </p>
        </div>
      </dl>
    </section>
  );
}

function SurplusToneIcon({ tone }) {
  if (tone === 'healthy') {
    return <TrendingUp className="w-3 h-3" aria-hidden="true" />;
  }
  if (tone === 'deficit') {
    return <TrendingDown className="w-3 h-3" aria-hidden="true" />;
  }
  return <AlertTriangle className="w-3 h-3" aria-hidden="true" />;
}

function resolveSurplusToneStyle(tone) {
  if (tone === 'healthy') {
    return {
      borderClass: 'border-emerald-500/25',
      valueClass: 'text-emerald-400',
      badgeClass: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300',
    };
  }
  if (tone === 'tight') {
    return {
      borderClass: 'border-amber-500/30',
      valueClass: 'text-amber-300',
      badgeClass: 'bg-amber-500/15 border-amber-500/30 text-amber-300',
    };
  }
  if (tone === 'deficit') {
    return {
      borderClass: 'border-rose-500/35',
      valueClass: 'text-rose-400',
      badgeClass: 'bg-rose-500/15 border-rose-500/30 text-rose-300',
    };
  }
  return {
    borderClass: 'border-white/[0.08]',
    valueClass: 'text-neutral-200',
    badgeClass: 'bg-neutral-800 border-white/10 text-neutral-300',
  };
}

function resolveSurplusStatusLabel(tone) {
  if (tone === 'healthy') return 'Mês no azul';
  if (tone === 'tight') return 'Margem apertada';
  if (tone === 'deficit') return 'Déficit previsto';
  return 'Informe sua renda prevista';
}

function formatSignedSurplus(amount) {
  if (amount < 0) return `-${formatCurrency(Math.abs(amount))}`;
  return formatCurrency(amount);
}

function resolveOverdueNoun(count) {
  if (count === 1) return 'conta vencida';
  return 'contas vencidas';
}

function resolveSubscriptionMonthNoun(count) {
  if (count === 1) return 'assinatura cobrada neste mês';
  return 'assinaturas cobradas neste mês';
}

function formatOptionalInstallmentsSuffix(totalDebtInstallments) {
  if (!totalDebtInstallments || totalDebtInstallments <= 0) return '';
  return ` • Parcelas: ${formatCurrency(totalDebtInstallments)}`;
}

function formatOptionalUnlinkedSuffix(unlinkedExpenses) {
  if (!unlinkedExpenses || unlinkedExpenses <= 0) return '';
  return ` • Avulsos: ${formatCurrency(unlinkedExpenses)}`;
}
