import React, { useState } from 'react';
import {
  CreditCard,
  Flame,
  TrendingUp,
  PiggyBank,
  History,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { formatCurrency } from '../domain/formatters';

const INSIGHT_TABS = [
  { id: 'overview', label: 'Vilão & Cartões' },
  { id: 'history', label: 'Evolução & Inflação' },
];

/**
 * Lazy-loaded financial insights card:
 * - Tab 1: Top Budget Villain + Spend by Card / Payment Method
 * - Tab 2: Personal Subscription Inflation + Paused Savings + Historical Monthly Evolution
 */
export function InsightsPanelCard({
  topVillain,
  paymentBreakdown,
  personalInflation,
  pausedSavings,
  monthlyHistory,
}) {
  const [activeTab, setActiveTab] = useState('overview');

  const hasCards = paymentBreakdown.length > 0;
  const hasHistory = monthlyHistory.length > 0;
  const hasMultipleMonths = monthlyHistory.length > 1;
  const hasInflationData = personalInflation.adjustedCount > 0;

  return (
    <section
      aria-labelledby="insights-panel-heading"
      className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-5 subtle-ring space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h2
            id="insights-panel-heading"
            className="text-xs font-semibold uppercase tracking-wider text-neutral-400"
          >
            Raio-X Financeiro
          </h2>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            Vilão do orçamento, faturas por cartão, inflação e histórico mensal
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Seções do Raio-X Financeiro"
          className="inline-flex items-center gap-1 bg-neutral-950 p-1 rounded-lg border border-white/[0.06] self-start sm:self-auto"
        >
          {INSIGHT_TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            const tabClass = resolveTabClass(isSelected);
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${tabClass}`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Top Budget Villain */}
          <div className="md:col-span-5 p-3.5 rounded-xl bg-neutral-950/70 border border-white/[0.06] flex flex-col justify-between gap-3">
            <div className="flex items-center gap-2 text-[11px] font-medium text-neutral-400">
              <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
              <span>Top Vilão do Orçamento</span>
            </div>

            {topVillain && (
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-white truncate">
                  {topVillain.name}
                </p>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-bold font-mono text-rose-400 tabular-nums">
                    {formatCurrency(topVillain.monthlyBrl)}
                    <span className="text-[10px] font-sans font-normal text-neutral-500">
                      /mês
                    </span>
                  </span>
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/20 text-rose-300">
                    {topVillain.percent}% do total
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500">
                  Categoria: {topVillain.category}
                </p>
              </div>
            )}

            {!topVillain && (
              <p className="text-xs text-neutral-500 leading-relaxed">
                Adicione assinaturas ativas para identificar qual plano pesa mais no seu mês.
              </p>
            )}
          </div>

          {/* Spend by Card / Payment Method */}
          <div className="md:col-span-7 p-3.5 rounded-xl bg-neutral-950/70 border border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[11px] font-medium text-neutral-400">
                <CreditCard className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Gasto por Cartão / Forma de Pagamento</span>
              </div>
              <span className="text-[10px] text-neutral-500">
                {paymentBreakdown.length} {resolveCardNoun(paymentBreakdown.length)}
              </span>
            </div>

            {hasCards && (
              <ul className="space-y-2.5" role="list">
                {paymentBreakdown.slice(0, 5).map((cardEntry) => (
                  <li key={cardEntry.label} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-neutral-200 truncate">
                        {cardEntry.label}{' '}
                        <span className="text-[10px] text-neutral-500">
                          ({cardEntry.count})
                        </span>
                      </span>
                      <span className="font-mono text-white tabular-nums shrink-0">
                        {formatCurrency(cardEntry.monthlyTotal)}
                        <span className="text-[10px] text-neutral-500 ml-1">
                          ({cardEntry.percent}%)
                        </span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-400/80 rounded-full transition-all duration-300"
                        style={{ width: `${cardEntry.percent}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {!hasCards && (
              <p className="text-xs text-neutral-500 leading-relaxed">
                Agrupa quanto cai em cada cartão ou Pix para você evitar surpresas no limite.
              </p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Personal Subscription Inflation */}
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-white/[0.06] space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] font-medium text-neutral-400">
                <TrendingUp className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                <span>Inflação Pessoal de Assinaturas</span>
              </div>

              {hasInflationData && (
                <div>
                  <div className="flex items-baseline gap-2">
                    <span
                      className={`text-lg font-bold font-mono tabular-nums ${resolveInflationTextClass(
                        personalInflation.deltaPercent
                      )}`}
                    >
                      {formatSignedPercent(personalInflation.deltaPercent)}
                    </span>
                    <span className="text-[11px] font-mono text-neutral-400">
                      ({formatSignedCurrency(personalInflation.deltaBrl)}/mês)
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    {personalInflation.adjustedCount}{' '}
                    {resolveAdjustedNoun(personalInflation.adjustedCount)} com alteração de preço registrada.
                  </p>
                </div>
              )}

              {!hasInflationData && (
                <p className="text-xs text-neutral-500 leading-relaxed">
                  Quando você editar o valor de alguma assinatura, o histórico de reajustes aparece aqui automaticamente.
                </p>
              )}
            </div>

            {/* Paused Savings */}
            <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-white/[0.06] space-y-1.5">
              <div className="flex items-center gap-2 text-[11px] font-medium text-neutral-400">
                <PiggyBank className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Economia com Planos Pausados</span>
              </div>

              {pausedSavings.pausedCount > 0 && (
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-bold font-mono text-emerald-400 tabular-nums">
                      {formatCurrency(pausedSavings.annualSaved)}
                      <span className="text-[10px] font-sans font-normal text-neutral-500">
                        /ano
                      </span>
                    </span>
                    <span className="text-[11px] font-mono text-neutral-400">
                      ({formatCurrency(pausedSavings.monthlySaved)}/mês)
                    </span>
                  </div>
                  <p className="text-[11px] text-neutral-500 mt-0.5">
                    {pausedSavings.pausedCount}{' '}
                    {resolvePausedNoun(pausedSavings.pausedCount)} fora da fatura ativa.
                  </p>
                </div>
              )}

              {pausedSavings.pausedCount === 0 && (
                <p className="text-xs text-neutral-500 leading-relaxed">
                  Pause planos que não está usando para acompanhar quanto está economizando no ano.
                </p>
              )}
            </div>
          </div>

          {/* Monthly Historical Evolution */}
          <div className="p-3.5 rounded-xl bg-neutral-950/70 border border-white/[0.06] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[11px] font-medium text-neutral-400">
                <History className="w-3.5 h-3.5 text-indigo-400 shrink-0" aria-hidden="true" />
                <span>Histórico de Meses Passados (Evolução &amp; Economia)</span>
              </div>
              <span className="text-[10px] font-mono text-neutral-500">
                {monthlyHistory.length}{' '}
                {resolveMonthNoun(monthlyHistory.length)}
              </span>
            </div>

            {hasHistory && (
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={monthlyHistory}
                    margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(255,255,255,0.06)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fill: '#737373', fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: '#737373', fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) => `R$${Math.round(value)}`}
                    />
                    <Tooltip content={<HistoryTooltip />} />
                    <Area
                      type="monotone"
                      dataKey="monthlyTotal"
                      name="Gasto Mensal"
                      stroke="#6366f1"
                      fill="#6366f1"
                      fillOpacity={0.2}
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="savedMonthly"
                      name="Economia (Pausadas)"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.18}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}

            {!hasMultipleMonths && (
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                O PulseFi salva automaticamente um registro a cada mês para você comparar a evolução dos seus gastos e economias ao longo do tempo.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default InsightsPanelCard;

function HistoryTooltip({ active, payload, label }) {
  const hasPayload = Boolean(active) && Boolean(payload?.length);
  if (!hasPayload) return null;

  const snapshot = payload[0].payload;
  return (
    <div className="bg-neutral-900 border border-white/10 rounded-lg px-3 py-2 shadow-xl text-[11px] space-y-1">
      <div className="font-semibold text-white">{label}</div>
      <div className="font-mono text-indigo-300">
        Gasto ativo: {formatCurrency(snapshot.monthlyTotal)}/mês
      </div>
      <div className="font-mono text-emerald-300">
        Economia pausadas: {formatCurrency(snapshot.savedMonthly)}/mês
      </div>
    </div>
  );
}

function resolveTabClass(isSelected) {
  if (isSelected) return 'bg-white text-neutral-950 shadow-sm';
  return 'text-neutral-400 hover:text-white';
}

function resolveInflationTextClass(deltaPercent) {
  if (deltaPercent > 0) return 'text-rose-400';
  if (deltaPercent < 0) return 'text-emerald-400';
  return 'text-neutral-200';
}

function formatSignedPercent(deltaPercent) {
  if (deltaPercent > 0) return `+${deltaPercent}%`;
  return `${deltaPercent}%`;
}

function formatSignedCurrency(deltaBrl) {
  if (deltaBrl > 0) return `+${formatCurrency(deltaBrl)}`;
  return formatCurrency(deltaBrl);
}

function resolveCardNoun(count) {
  if (count === 1) return 'meio';
  return 'meios';
}

function resolveAdjustedNoun(count) {
  if (count === 1) return 'plano';
  return 'planos';
}

function resolvePausedNoun(count) {
  if (count === 1) return 'assinatura pausada';
  return 'assinaturas pausadas';
}

function resolveMonthNoun(count) {
  if (count === 1) return 'mês registrado';
  return 'meses registrados';
}
