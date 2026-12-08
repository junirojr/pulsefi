import React, { useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { formatCurrency } from '../domain/formatters';

/**
 * Interactive Donut chart and proportional progress bars by spending category,
 * with toggle between Real Ledger expenses and Subscriptions.
 */
export function CategoryDistributionCard({
  breakdown,
  monthlyTotal,
  ledgerDistribution = { items: [], total: 0 },
  sectionRef,
}) {
  const hasLedgerData = Array.isArray(ledgerDistribution?.items) && ledgerDistribution.items.length > 0;
  const [sourceMode, setSourceMode] = useState('ledger');

  const isLedgerMode = hasLedgerData && sourceMode === 'ledger';
  const activeBreakdown = resolveActiveBreakdown(isLedgerMode, ledgerDistribution.items, breakdown);
  const activeTotal = resolveActiveTotal(isLedgerMode, ledgerDistribution.total, monthlyTotal);
  const hasCategories = activeBreakdown.length > 0;
  const groupNoun = resolveGroupNoun(activeBreakdown.length);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="category-distribution-heading"
      className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-5 subtle-ring"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h2
            id="category-distribution-heading"
            className="text-xs font-semibold uppercase tracking-wider text-neutral-400"
          >
            Distribuição
          </h2>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            {resolveDistributionSubtitle(isLedgerMode)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {hasLedgerData && (
            <div className="inline-flex items-center bg-neutral-950 p-0.5 rounded-lg border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setSourceMode('ledger')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors ${resolveSourceBtnClass(
                  isLedgerMode
                )}`}
              >
                Extrato
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('subscriptions')}
                className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors ${resolveSourceBtnClass(
                  !isLedgerMode
                )}`}
              >
                Assinaturas
              </button>
            </div>
          )}
          <span className="text-xs font-mono text-neutral-400 tabular-nums">
            {formatCurrency(activeTotal)}/mês
          </span>
        </div>
      </div>

      {hasCategories && (
        <div className="flex items-center gap-5 my-2">
          <div
            className="relative w-24 h-24 flex-shrink-0 flex items-center justify-center"
            role="img"
            aria-label={`Gráfico de distribuição mensal em ${activeBreakdown.length} ${groupNoun}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={activeBreakdown}
                  cx="50%"
                  cy="50%"
                  innerRadius={30}
                  outerRadius={44}
                  paddingAngle={2}
                  dataKey="value"
                  stroke="none"
                >
                  {activeBreakdown.map((categorySlice) => (
                    <Cell key={categorySlice.name} fill={categorySlice.color} />
                  ))}
                </Pie>
                <Tooltip content={<DonutTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xs font-semibold text-white leading-none">
                {activeBreakdown.length}
              </span>
              <span className="text-[9px] uppercase tracking-wider text-neutral-500 mt-0.5">
                {groupNoun}
              </span>
            </div>
          </div>

          <ul className="flex-1 space-y-2.5 text-xs min-w-0" role="list">
            {activeBreakdown.slice(0, 6).map((categorySlice) => (
              <li key={categorySlice.name} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-1.5 truncate">
                    <span
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: categorySlice.color }}
                    />
                    <span className="text-neutral-300 truncate">
                      {categorySlice.name}
                    </span>
                  </div>
                  <span className="font-mono text-neutral-400 tabular-nums ml-2">
                    {categorySlice.percent}%
                  </span>
                </div>
                <div className="w-full h-1 bg-neutral-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${categorySlice.percent}%`,
                      backgroundColor: categorySlice.color,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!hasCategories && (
        <div className="py-5 px-2 text-center text-xs text-neutral-400 leading-relaxed">
          Mostra onde está a maior fatia dos seus gastos (Streaming, Software, Academia ou categorias que você criar).
        </div>
      )}
    </section>
  );
}

export default CategoryDistributionCard;

function resolveActiveBreakdown(isLedgerMode, ledgerItems, subscriptionItems) {
  if (isLedgerMode) return ledgerItems;
  return subscriptionItems;
}

function resolveActiveTotal(isLedgerMode, ledgerTotal, subscriptionTotal) {
  if (isLedgerMode) return ledgerTotal;
  return subscriptionTotal;
}

function resolveDistributionSubtitle(isLedgerMode) {
  if (isLedgerMode) return 'Gastos realizados no mês por categoria';
  return 'Alocação de assinaturas por vertical';
}

function resolveSourceBtnClass(isActive) {
  if (isActive) return 'bg-neutral-800 text-white';
  return 'text-neutral-400 hover:text-neutral-200';
}

function DonutTooltip({ active, payload }) {
  const hasPayload = Boolean(active) && Boolean(payload?.length);
  if (!hasPayload) return null;

  const categorySlice = payload[0].payload;
  return (
    <div className="bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 shadow-xl text-[11px]">
      <div className="flex items-center gap-1.5">
        <span
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: categorySlice.color }}
        />
        <span className="font-medium text-white">{categorySlice.name}</span>
      </div>
      <div className="font-mono text-neutral-300 mt-0.5">
        {formatCurrency(categorySlice.value)}/mês ({categorySlice.percent}%)
      </div>
    </div>
  );
}

function resolveGroupNoun(count) {
  if (count === 1) return 'Grupo';
  return 'Grupos';
}
