import React from 'react';
import {
  Landmark,
  Gauge,
  ShieldCheck,
  PiggyBank,
  CalendarCheck2,
  BarChart3,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { formatCurrency } from '../domain/formatters';

/**
 * Wave 7 Consolidated Executive KPIs + 6-Month Real Ledger Evolution chart.
 */
export function ConsolidatedKpisCard({ kpis, ledger6MonthEvolution = [] }) {
  const hasEvolutionData = ledger6MonthEvolution.some(
    (entry) => entry.income > 0 || entry.expense > 0
  );

  return (
    <section
      aria-labelledby="consolidated-kpis-heading"
      className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 subtle-ring space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
        <div>
          <h3
            id="consolidated-kpis-heading"
            className="text-xs font-semibold text-white uppercase tracking-wider"
          >
            Painel Executivo Consolidado
          </h3>
          <p className="text-[11px] text-neutral-400 mt-0.5">
            Patrimônio líquido, comprometimento, reserva, poupança e horizonte de dívidas
          </p>
        </div>
      </div>

      {/* 5 Executive KPIs */}
      <dl className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
        <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
          <dt className="text-[10px] text-neutral-400 flex items-center gap-1.5">
            <Landmark className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Patrimônio Líquido</span>
          </dt>
          <dd
            className={`text-sm font-semibold font-mono tabular-nums mt-1 ${resolveNetWorthClass(
              kpis.netWorth
            )}`}
          >
            {formatSignedCurrency(kpis.netWorth)}
          </dd>
          <p className="text-[10px] text-neutral-500 mt-0.5 truncate">
            Ativos {formatCurrency(kpis.totalAssets)}
          </p>
        </div>

        <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
          <dt className="text-[10px] text-neutral-400 flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-indigo-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Comprometimento</span>
          </dt>
          <dd
            className={`text-sm font-semibold font-mono tabular-nums mt-1 ${resolveCommitmentClass(
              kpis.commitmentTone
            )}`}
          >
            {kpis.commitmentPct.toFixed(0)}%
          </dd>
          <p className="text-[10px] text-neutral-500 mt-0.5 truncate">
            {resolveCommitmentLabel(kpis.commitmentTone)}
          </p>
        </div>

        <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
          <dt className="text-[10px] text-neutral-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Runway (Reserva)</span>
          </dt>
          <dd className="text-sm font-semibold font-mono text-white tabular-nums mt-1">
            {kpis.runwayMonths.toFixed(1)} meses
          </dd>
          <p className="text-[10px] text-neutral-500 mt-0.5 truncate">
            Líquido {formatCurrency(kpis.liquidReserves)}
          </p>
        </div>

        <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
          <dt className="text-[10px] text-neutral-400 flex items-center gap-1.5">
            <PiggyBank className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Taxa de Poupança</span>
          </dt>
          <dd className="text-sm font-semibold font-mono text-white tabular-nums mt-1">
            {kpis.savingsRatePct.toFixed(0)}%
          </dd>
          <p className="text-[10px] text-neutral-500 mt-0.5 truncate">
            {formatCurrency(kpis.totalMonthlySavings)}/mês
          </p>
        </div>

        <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06] col-span-2 lg:col-span-1">
          <dt className="text-[10px] text-neutral-400 flex items-center gap-1.5">
            <CalendarCheck2 className="w-3.5 h-3.5 text-purple-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Próximo Alívio</span>
          </dt>
          {kpis.debtRelief && (
            <>
              <dd className="text-sm font-semibold font-mono text-emerald-400 tabular-nums mt-1">
                +{formatCurrency(kpis.debtRelief.monthlyReliefAmount)}
              </dd>
              <p className="text-[10px] text-neutral-400 mt-0.5 truncate">
                {kpis.debtRelief.title} ({kpis.debtRelief.reliefMonthLabel})
              </p>
            </>
          )}
          {!kpis.debtRelief && (
            <>
              <dd className="text-sm font-semibold font-mono text-emerald-400 mt-1">
                Livre
              </dd>
              <p className="text-[10px] text-neutral-500 mt-0.5 truncate">
                Sem parcelas em aberto
              </p>
            </>
          )}
        </div>
      </dl>

      {/* 6-Month Real Ledger Evolution */}
      {hasEvolutionData && (
        <div className="pt-2 border-t border-white/[0.06] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <h4 className="text-[11px] font-semibold text-neutral-200">
                Evolução Real (6 Meses — Entradas vs. Saídas)
              </h4>
            </div>
            <div className="flex items-center gap-3 text-[10px] text-neutral-400">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm bg-emerald-500" />
                Entradas
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm bg-rose-500" />
                Saídas
              </span>
            </div>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={ledger6MonthEvolution}
                margin={{ top: 4, right: 4, left: -16, bottom: 0 }}
              >
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#a3a3a3', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#737373', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(value)}
                  contentStyle={{
                    backgroundColor: '#171717',
                    borderColor: 'rgba(255,255,255,0.1)',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="income"
                  name="Entradas"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="expense"
                  name="Saídas"
                  fill="#f43f5e"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
}

function resolveNetWorthClass(value) {
  if (value > 0) return 'text-emerald-400';
  if (value < 0) return 'text-rose-400';
  return 'text-white';
}

function formatSignedCurrency(value) {
  if (value < 0) return `-${formatCurrency(Math.abs(value))}`;
  return formatCurrency(value);
}

function resolveCommitmentClass(tone) {
  if (tone === 'healthy') return 'text-emerald-400';
  if (tone === 'warning') return 'text-amber-400';
  if (tone === 'critical') return 'text-rose-400';
  return 'text-neutral-300';
}

function resolveCommitmentLabel(tone) {
  if (tone === 'healthy') return 'Saudável (≤ 50%)';
  if (tone === 'warning') return 'Atenção (50–70%)';
  if (tone === 'critical') return 'Elevado (> 70%)';
  return 'Informe sua renda';
}

export default ConsolidatedKpisCard;
