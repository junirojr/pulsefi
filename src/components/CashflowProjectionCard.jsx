import React, { useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  CartesianGrid,
} from 'recharts';
import { BarChart3, Sparkles } from 'lucide-react';
import { formatCurrency } from '../domain/formatters';

/**
 * Stacked 12-month cashflow projection bar chart supporting both:
 * - Consolidated view (Subscriptions + Recurring Bills + Debt Installments)
 * - Subscriptions-only view (Monthly recurring + Annual renewal spikes)
 */
export function CashflowProjectionCard({
  projection,
  consolidatedMonths = [],
  monthlyBudget,
  sectionRef,
}) {
  const { months, peakMonth } = projection;
  const hasConsolidatedExtras = consolidatedMonths.some(
    (item) => item.recurringBillsTotal > 0 || item.debtInstallmentsTotal > 0
  );
  const [viewMode, setViewMode] = useState(() =>
    resolveInitialCashflowMode(hasConsolidatedExtras)
  );

  const isConsolidatedView = hasConsolidatedExtras && viewMode === 'consolidated';
  const chartData = resolveChartData(isConsolidatedView, consolidatedMonths, months);
  const hasAnyProjectedSpend = chartData.some((cashflowMonth) =>
    resolveMonthTotal(isConsolidatedView, cashflowMonth) > 0
  );
  const hasBudgetLine = !isConsolidatedView && Boolean(monthlyBudget) && monthlyBudget > 0;

  return (
    <section
      ref={sectionRef}
      aria-labelledby="cashflow-projection-heading"
      className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 subtle-ring"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h2
            id="cashflow-projection-heading"
            className="text-xs font-semibold uppercase tracking-wider text-neutral-300 flex items-center gap-2"
          >
            <BarChart3 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            Fluxo de Caixa — 12 Meses
          </h2>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            {resolveSubtitle(isConsolidatedView)}
          </p>
        </div>

        <div className="flex items-center gap-3 text-[11px] flex-wrap">
          {hasConsolidatedExtras && (
            <div className="inline-flex items-center bg-neutral-950 p-0.5 rounded-lg border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setViewMode('consolidated')}
                className={`px-2 py-1 rounded-md text-[10px] font-medium transition-colors ${resolveToggleBtnClass(
                  isConsolidatedView
                )}`}
              >
                Visão Completa
              </button>
              <button
                type="button"
                onClick={() => setViewMode('subscriptions')}
                className={`px-2 py-1 rounded-md text-[10px] font-medium transition-colors ${resolveToggleBtnClass(
                  !isConsolidatedView
                )}`}
              >
                Assinaturas
              </button>
            </div>
          )}

          {isConsolidatedView && (
            <>
              <span className="flex items-center gap-1.5 text-neutral-400">
                <span className="w-2 h-2 rounded-sm bg-indigo-500" />
                Assinaturas
              </span>
              <span className="flex items-center gap-1.5 text-neutral-400">
                <span className="w-2 h-2 rounded-sm bg-cyan-500" />
                Contas Fixas
              </span>
              <span className="flex items-center gap-1.5 text-neutral-400">
                <span className="w-2 h-2 rounded-sm bg-amber-500" />
                Parcelas
              </span>
            </>
          )}

          {!isConsolidatedView && (
            <>
              <span className="flex items-center gap-1.5 text-neutral-400">
                <span className="w-2 h-2 rounded-sm bg-indigo-500" />
                Mensal
              </span>
              <span className="flex items-center gap-1.5 text-neutral-400">
                <span className="w-2 h-2 rounded-sm bg-emerald-400" />
                Anual
              </span>
              {peakMonth && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 font-medium">
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  Pico em {peakMonth.fullLabel}:{' '}
                  <span className="font-mono">{formatCurrency(peakMonth.total)}</span>
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {hasAnyProjectedSpend && (
        <div
          className="h-44 w-full"
          role="img"
          aria-label="Gráfico de projeção de fluxo de caixa para os próximos 12 meses"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 6, left: -18, bottom: 0 }}
              barCategoryGap="24%"
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="rgba(255,255,255,0.05)"
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#737373', fontSize: 10 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#737373', fontSize: 10 }}
                tickFormatter={formatCompactAxisValue}
              />
              <Tooltip
                content={resolveTooltipElement(isConsolidatedView)}
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
              />
              {hasBudgetLine && (
                <ReferenceLine
                  y={monthlyBudget}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                />
              )}
              {isConsolidatedView && (
                <>
                  <Bar
                    dataKey="subscriptionsTotal"
                    stackId="cashflow"
                    fill="#6366f1"
                    radius={[0, 0, 3, 3]}
                  />
                  <Bar
                    dataKey="recurringBillsTotal"
                    stackId="cashflow"
                    fill="#06b6d4"
                  />
                  <Bar
                    dataKey="debtInstallmentsTotal"
                    stackId="cashflow"
                    fill="#f59e0b"
                    radius={[3, 3, 0, 0]}
                  />
                </>
              )}
              {!isConsolidatedView && (
                <>
                  <Bar
                    dataKey="monthlyRecurring"
                    stackId="cashflow"
                    fill="#6366f1"
                    radius={[0, 0, 3, 3]}
                  />
                  <Bar
                    dataKey="annualRenewals"
                    stackId="cashflow"
                    fill="#10b981"
                    radius={[3, 3, 0, 0]}
                  />
                </>
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {!hasAnyProjectedSpend && (
        <div className="h-32 flex items-center justify-center text-xs text-neutral-500">
          Adicione assinaturas, contas fixas ou parcelas para visualizar a projeção anual.
        </div>
      )}
    </section>
  );
}

export default CashflowProjectionCard;

function resolveInitialCashflowMode(hasConsolidatedExtras) {
  if (hasConsolidatedExtras) return 'consolidated';
  return 'subscriptions';
}

function resolveChartData(isConsolidatedView, consolidatedMonths, months) {
  if (isConsolidatedView) return consolidatedMonths;
  return months;
}

function resolveMonthTotal(isConsolidatedView, month) {
  if (isConsolidatedView) return Number(month?.consolidatedTotal || 0);
  return Number(month?.total || 0);
}

function resolveSubtitle(isConsolidatedView) {
  if (isConsolidatedView) {
    return 'Assinaturas + contas fixas recorrentes + parcelas de dívidas';
  }
  return 'Base mensal recorrente + picos de renovações anuais';
}

function resolveToggleBtnClass(isActive) {
  if (isActive) return 'bg-neutral-800 text-white';
  return 'text-neutral-400 hover:text-neutral-200';
}

function resolveTooltipElement(isConsolidatedView) {
  if (isConsolidatedView) return <ConsolidatedCashflowTooltip />;
  return <CashflowTooltip />;
}

function ConsolidatedCashflowTooltip({ active, payload }) {
  const hasPayload = Boolean(active) && Boolean(payload?.length);
  if (!hasPayload) return null;

  const entry = payload[0].payload;
  return (
    <div className="bg-neutral-900 border border-white/10 rounded-lg p-2.5 shadow-xl text-[11px] space-y-1">
      <p className="font-semibold text-white">{entry.fullLabel || entry.label}</p>
      <p className="text-indigo-300 font-mono">
        Assinaturas: {formatCurrency(entry.subscriptionsTotal)}
      </p>
      <p className="text-cyan-300 font-mono">
        Contas Fixas: {formatCurrency(entry.recurringBillsTotal)}
      </p>
      <p className="text-amber-300 font-mono">
        Parcelas: {formatCurrency(entry.debtInstallmentsTotal)}
      </p>
      <p className="text-white font-semibold font-mono pt-1 border-t border-white/10">
        Total: {formatCurrency(entry.consolidatedTotal)}
      </p>
    </div>
  );
}

function CashflowTooltip({ active, payload }) {
  const hasPayload = Boolean(active) && Boolean(payload?.length);
  if (!hasPayload) return null;

  const cashflowMonth = payload[0].payload;

  return (
    <div className="bg-neutral-900 border border-white/10 rounded-lg px-3 py-2 shadow-2xl text-[11px] space-y-1 min-w-[170px]">
      <div className="flex items-center justify-between border-b border-white/[0.06] pb-1">
        <span className="font-semibold text-white uppercase tracking-wide">
          {cashflowMonth.fullLabel}
        </span>
        <span className="font-mono font-semibold text-emerald-400">
          {formatCurrency(cashflowMonth.total)}
        </span>
      </div>
      <div className="flex items-center justify-between text-neutral-300">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-sm bg-indigo-500" />
          Mensais
        </span>
        <span className="font-mono">
          {formatCurrency(cashflowMonth.monthlyRecurring)}
        </span>
      </div>
      {cashflowMonth.annualRenewals > 0 && (
        <div className="pt-0.5 space-y-0.5">
          <div className="flex items-center justify-between text-emerald-300">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm bg-emerald-400" />
              Anuais
            </span>
            <span className="font-mono">
              {formatCurrency(cashflowMonth.annualRenewals)}
            </span>
          </div>
          <p className="text-[10px] text-neutral-400 truncate pl-3.5">
            {cashflowMonth.renewalNames.join(', ')}
          </p>
        </div>
      )}
    </div>
  );
}

function formatCompactAxisValue(axisValue) {
  if (axisValue >= 1000) return `${(axisValue / 1000).toFixed(1)}k`;
  return `${axisValue}`;
}
