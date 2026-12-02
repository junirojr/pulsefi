import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { formatCurrency } from '../domain/formatters';

function DonutTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 shadow-xl text-[11px]">
      <div className="flex items-center gap-1.5">
        <span
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: item.color }}
        />
        <span className="font-medium text-white">{item.name}</span>
      </div>
      <div className="font-mono text-neutral-300 mt-0.5">
        {formatCurrency(item.value)}/mês ({item.percent}%)
      </div>
    </div>
  );
}

/**
 * Gráfico Donut interativo + barras proporcionais de gastos por categoria.
 */
export function CategoryDistributionCard({ breakdown, monthlyTotal, sectionRef }) {
  return (
    <div
      ref={sectionRef}
      className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-5 subtle-ring"
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
            Distribuição
          </h3>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            Alocação de capital por vertical
          </p>
        </div>
        <span className="text-xs font-mono text-neutral-400 tabular-nums">
          {formatCurrency(monthlyTotal)}/mês
        </span>
      </div>

      {breakdown.length > 0 ? (
        <div className="flex items-center gap-5 my-2">
          <div className="relative w-24 h-24 flex-shrink-0 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={breakdown}
                  cx="50%"
                  cy="50%"
                  innerRadius={30}
                  outerRadius={44}
                  paddingAngle={2}
                  dataKey="value"
                  stroke="none"
                >
                  {breakdown.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<DonutTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-xs font-semibold text-white leading-none">
                {breakdown.length}
              </span>
              <span className="text-[9px] uppercase tracking-wider text-neutral-500 mt-0.5">
                {breakdown.length === 1 ? 'Grupo' : 'Grupos'}
              </span>
            </div>
          </div>

          <div className="flex-1 space-y-2.5 text-xs min-w-0">
            {breakdown.map((item) => (
              <div key={item.name} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-1.5 truncate">
                    <span
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-neutral-300 truncate">{item.name}</span>
                  </div>
                  <span className="font-mono text-neutral-400 tabular-nums ml-2">
                    {item.percent}%
                  </span>
                </div>
                <div className="w-full h-1 bg-neutral-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${item.percent}%`,
                      backgroundColor: item.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="py-6 text-center text-xs text-neutral-500">
          Sem registros ativos para cálculo de distribuição.
        </div>
      )}
    </div>
  );
}
