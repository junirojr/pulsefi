import React from 'react';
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

function CashflowTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;

  return (
    <div className="bg-neutral-900 border border-white/10 rounded-lg px-3 py-2 shadow-2xl text-[11px] space-y-1 min-w-[170px]">
      <div className="flex items-center justify-between border-b border-white/[0.06] pb-1">
        <span className="font-semibold text-white uppercase tracking-wide">
          {item.fullLabel}
        </span>
        <span className="font-mono font-semibold text-emerald-400">
          {formatCurrency(item.total)}
        </span>
      </div>
      <div className="flex items-center justify-between text-neutral-300">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-sm bg-indigo-500" />
          Mensais
        </span>
        <span className="font-mono">{formatCurrency(item.monthlyRecurring)}</span>
      </div>
      {item.annualRenewals > 0 && (
        <div className="pt-0.5 space-y-0.5">
          <div className="flex items-center justify-between text-emerald-300">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-sm bg-emerald-400" />
              Anuais
            </span>
            <span className="font-mono">{formatCurrency(item.annualRenewals)}</span>
          </div>
          <p className="text-[10px] text-neutral-400 truncate pl-3.5">
            {item.renewalNames.join(', ')}
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Gráfico de barras empilhadas com projeção de fluxo de caixa para os próximos 12 meses,
 * destacando picos causados por renovações anuais e linha de teto orçamentário.
 */
export function CashflowProjectionCard({ projection, monthlyBudget, sectionRef }) {
  const { months, peakMonth } = projection;
  const hasAnyValue = months.some((m) => m.total > 0);

  return (
    <div
      ref={sectionRef}
      className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 subtle-ring"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-300 flex items-center gap-2">
            <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
            Fluxo de Caixa — 12 Meses
          </h3>
          <p className="text-[11px] text-neutral-500 mt-0.5">
            Base mensal recorrente + picos de renovações anuais
          </p>
        </div>

        <div className="flex items-center gap-3 text-[11px] flex-wrap">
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
              <Sparkles className="w-3 h-3" />
              Pico em {peakMonth.fullLabel}:{' '}
              <span className="font-mono">{formatCurrency(peakMonth.total)}</span>
            </span>
          )}
        </div>
      </div>

      {hasAnyValue ? (
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={months}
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
                tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`)}
              />
              <Tooltip
                content={<CashflowTooltip />}
                cursor={{ fill: 'rgba(255,255,255,0.04)' }}
              />
              {monthlyBudget && monthlyBudget > 0 && (
                <ReferenceLine
                  y={monthlyBudget}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  strokeOpacity={0.65}
                />
              )}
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
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-32 flex items-center justify-center text-xs text-neutral-500">
          Adicione assinaturas para visualizar a projeção anual.
        </div>
      )}
    </div>
  );
}
