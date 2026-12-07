import React, { useState } from 'react';
import {
  Plus,
  RefreshCw,
  Edit3,
  Trash2,
  ArrowUpDown,
  TrendingUp,
  SlidersHorizontal,
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { ASSET_CLASSES } from '../domain/investments';
import { formatCurrency } from '../domain/formatters';

const ASSET_CLASS_META = Object.fromEntries(
  ASSET_CLASSES.map((item) => [item.id, item])
);

/**
 * Wave 6 Investments Panel (Phase 6A + Phase 6B):
 * - Portfolio KPIs (Total Invested, Current Value, Return, Monthly Deposits/Dividends)
 * - Class allocation Donut Chart + Rebalancing targets editor
 * - Live market quotes refresh (CoinGecko + Brapi)
 * - Asset list with 1-click Deposit/Withdrawal/Dividend, Edit, and Delete
 */
export function InvestmentsPanel({
  investments = [],
  portfolioSummary,
  rebalancing,
  allocationTargets,
  isRefreshingQuotes = false,
  onAddInvestment,
  onEditInvestment,
  onDeleteInvestment,
  onOpenMovementModal,
  onRefreshQuotes,
  onUpdateAllocationTargets,
}) {
  const [isEditingTargets, setIsEditingTargets] = useState(false);
  const [targetDrafts, setTargetDrafts] = useState(allocationTargets);

  const hasQuotableAssets = investments.some(
    (asset) => Boolean(asset.ticker) && Number(asset.quantity || 0) > 0
  );

  const handleToggleTargetEditor = () => {
    setTargetDrafts(allocationTargets);
    setIsEditingTargets((prev) => !prev);
  };

  const handleSaveTargets = (submitEvent) => {
    submitEvent.preventDefault();
    const cleaned = {};
    for (const cls of ASSET_CLASSES) {
      const parsed = Number(targetDrafts?.[cls.id] || 0);
      cleaned[cls.id] = resolvePositiveTarget(parsed);
    }
    onUpdateAllocationTargets(cleaned);
    setIsEditingTargets(false);
  };

  return (
    <div className="space-y-4">
      {/* Header + KPIs */}
      <section
        aria-labelledby="investments-heading"
        className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 subtle-ring space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
              <TrendingUp className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3
                id="investments-heading"
                className="text-xs font-semibold text-white"
              >
                Carteira de Investimentos
              </h3>
              <p className="text-[11px] text-neutral-400">
                Patrimônio, rentabilidade, cotações online e rebalanceamento
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasQuotableAssets && (
              <button
                type="button"
                disabled={isRefreshingQuotes}
                onClick={onRefreshQuotes}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-neutral-200 hover:text-white font-medium text-xs inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <RefreshCw
                  className={resolveRefreshIconClass(isRefreshingQuotes)}
                  aria-hidden="true"
                />
                Atualizar cotações
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleTargetEditor}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-neutral-200 hover:text-white font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Metas de alocação
            </button>
            <button
              type="button"
              onClick={onAddInvestment}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-neutral-200 active:scale-[0.98] text-neutral-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-all shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              Novo Ativo
            </button>
          </div>
        </div>

        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
            <dt className="text-[11px] text-neutral-400">Patrimônio Atual</dt>
            <dd className="text-base font-semibold font-mono text-white tabular-nums mt-1">
              {formatCurrency(portfolioSummary.totalCurrentValue)}
            </dd>
          </div>
          <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
            <dt className="text-[11px] text-neutral-400">Total Aportado</dt>
            <dd className="text-base font-semibold font-mono text-neutral-200 tabular-nums mt-1">
              {formatCurrency(portfolioSummary.totalInvested)}
            </dd>
          </div>
          <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
            <dt className="text-[11px] text-neutral-400">Rentabilidade</dt>
            <dd
              className={`text-base font-semibold font-mono tabular-nums mt-1 ${resolveReturnClass(
                portfolioSummary.totalReturnAmount
              )}`}
            >
              {formatSignedMoney(portfolioSummary.totalReturnAmount)}{' '}
              <span className="text-[11px]">
                ({formatSignedPct(portfolioSummary.totalReturnPct)})
              </span>
            </dd>
          </div>
          <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
            <dt className="text-[11px] text-neutral-400">
              Aportes / Proventos (mês)
            </dt>
            <dd className="text-xs font-mono text-neutral-200 tabular-nums mt-1.5 space-y-0.5">
              <div>Aportes: {formatCurrency(portfolioSummary.monthDeposits)}</div>
              <div className="text-emerald-400">
                Proventos: +{formatCurrency(portfolioSummary.monthDividends)}
              </div>
            </dd>
          </div>
        </dl>

        {/* Allocation Targets Editor (Phase 6B) */}
        {isEditingTargets && (
          <form
            onSubmit={handleSaveTargets}
            className="p-4 rounded-xl bg-neutral-950/80 border border-emerald-500/25 space-y-3"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-white">
                Definir meta ideal por classe (soma recomendada: 100%)
              </p>
              <span className="text-[11px] font-mono text-neutral-400">
                Soma: {computeDraftSum(targetDrafts)}%
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {ASSET_CLASSES.map((cls) => (
                <div key={cls.id}>
                  <label
                    htmlFor={`target-alloc-${cls.id}`}
                    className="block text-[10px] text-neutral-400 mb-1"
                  >
                    {cls.label} (%)
                  </label>
                  <input
                    id={`target-alloc-${cls.id}`}
                    type="number"
                    min="0"
                    max="100"
                    value={targetDrafts?.[cls.id] ?? 0}
                    onChange={(e) =>
                      setTargetDrafts((prev) => ({
                        ...prev,
                        [cls.id]: e.target.value,
                      }))
                    }
                    className="w-full min-h-[34px] bg-neutral-900 border border-white/10 rounded-lg px-2.5 text-xs font-mono text-white focus:outline-none focus:border-emerald-500/60"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingTargets(false)}
                className="min-h-[34px] px-3 rounded-lg text-xs text-neutral-400 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[34px] px-3.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs"
              >
                Salvar metas
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Allocation Donut + Rebalancing Guidance */}
      {portfolioSummary.totalCurrentValue > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 subtle-ring space-y-3">
            <h4 className="text-xs font-semibold text-white">
              Alocação por Classe
            </h4>
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="w-40 h-40 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={portfolioSummary.byClass}
                      dataKey="value"
                      nameKey="label"
                      innerRadius={44}
                      outerRadius={68}
                      paddingAngle={2}
                    >
                      {portfolioSummary.byClass.map((entry) => (
                        <Cell key={entry.id} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatCurrency(val)}
                      contentStyle={{
                        backgroundColor: '#171717',
                        borderColor: 'rgba(255,255,255,0.1)',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="flex-1 w-full space-y-1.5 text-xs" role="list">
                {portfolioSummary.byClass.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: entry.color }}
                      />
                      <span className="text-neutral-200 truncate">
                        {entry.label}
                      </span>
                    </div>
                    <span className="font-mono text-neutral-300 tabular-nums whitespace-nowrap">
                      {formatCurrency(entry.value)} ({entry.pct.toFixed(0)}%)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 subtle-ring space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-white">
                Rebalanceamento vs. Meta
              </h4>
              {!rebalancing.isTargetSumValid && (
                <span className="text-[10px] text-amber-400">
                  Soma das metas: {rebalancing.totalTargetPct}%
                </span>
              )}
            </div>
            <ul className="space-y-2 text-xs" role="list">
              {rebalancing.rows.map((row) => (
                <li
                  key={row.id}
                  className="p-2.5 rounded-lg bg-neutral-950/70 border border-white/[0.06] flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: row.color }}
                    />
                    <span className="font-medium text-white">{row.label}</span>
                    <span className="text-[11px] font-mono text-neutral-400">
                      {row.actualPct.toFixed(0)}% / {row.targetPct.toFixed(0)}%
                    </span>
                  </div>
                  <span className={resolveRebalanceBadgeClass(row.status)}>
                    {formatRebalanceSuggestion(row)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {/* Assets List */}
      <section className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 subtle-ring space-y-3">
        <h4 className="text-xs font-semibold text-white">
          Seus Ativos ({investments.length})
        </h4>

        {investments.length === 0 && (
          <div className="py-8 text-center space-y-2">
            <p className="text-xs font-medium text-neutral-300">
              Nenhum investimento cadastrado ainda
            </p>
            <p className="text-[11px] text-neutral-500 max-w-sm mx-auto">
              Cadastre seus CDBs, RDBs, Tesouro Direto, Ações, FIIs ou Cripto para acompanhar patrimônio, rentabilidade e rebalanceamento.
            </p>
          </div>
        )}

        {investments.length > 0 && (
          <ul className="space-y-2" role="list">
            {investments.map((asset) => {
              const meta = ASSET_CLASS_META[asset.assetClass] || ASSET_CLASS_META.outros;
              const returnVal = Math.round((asset.currentValue - asset.investedAmount) * 100) / 100;
              const returnPct = computeAssetReturnPct(returnVal, asset.investedAmount);

              return (
                <li
                  key={asset.id}
                  className="p-3 rounded-xl bg-neutral-950/70 border border-white/[0.06] flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="text-xs font-semibold text-white truncate">
                        {asset.name}
                      </span>
                      {asset.ticker && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300">
                          {asset.ticker}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-400">
                      {meta.label}
                      {formatOptionalSuffix(asset.institution)}
                      {formatOptionalQuantity(asset.quantity)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="text-right font-mono tabular-nums">
                      <p className="text-xs font-semibold text-white">
                        {formatCurrency(asset.currentValue)}
                      </p>
                      <p className={`text-[10px] ${resolveReturnClass(returnVal)}`}>
                        {formatSignedMoney(returnVal)} ({formatSignedPct(returnPct)})
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenMovementModal(asset)}
                        className="min-h-[32px] px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/25 text-emerald-300 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                      >
                        <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
                        Movimentar
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditInvestment(asset)}
                        aria-label={`Editar ${asset.name}`}
                        className="min-h-[32px] min-w-[32px] rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteInvestment(asset)}
                        aria-label={`Excluir ${asset.name}`}
                        className="min-h-[32px] min-w-[32px] rounded-lg text-neutral-400 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function resolveRefreshIconClass(isRefreshing) {
  if (isRefreshing) return 'w-3.5 h-3.5 animate-spin';
  return 'w-3.5 h-3.5';
}

function resolveReturnClass(value) {
  if (value > 0) return 'text-emerald-400';
  if (value < 0) return 'text-rose-400';
  return 'text-neutral-400';
}

function formatSignedMoney(value) {
  if (value > 0) return `+${formatCurrency(value)}`;
  if (value < 0) return `-${formatCurrency(Math.abs(value))}`;
  return formatCurrency(0);
}

function formatSignedPct(pct) {
  if (pct > 0) return `+${pct.toFixed(1)}%`;
  return `${pct.toFixed(1)}%`;
}

function computeAssetReturnPct(returnVal, investedAmount) {
  if (investedAmount <= 0) return 0;
  return (returnVal / investedAmount) * 100;
}

function formatOptionalSuffix(value) {
  if (!value) return '';
  return ` • ${value}`;
}

function formatOptionalQuantity(quantity) {
  if (!quantity || quantity <= 0) return '';
  return ` • ${quantity} un.`;
}

function computeDraftSum(drafts) {
  let sum = 0;
  for (const cls of ASSET_CLASSES) {
    sum += Number(drafts?.[cls.id] || 0);
  }
  return Math.round(sum);
}

function resolveRebalanceBadgeClass(status) {
  if (status === 'underweight') {
    return 'text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/25';
  }
  if (status === 'overweight') {
    return 'text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/25';
  }
  return 'text-[11px] font-medium px-2 py-0.5 rounded-full bg-white/[0.06] text-neutral-300';
}

function formatRebalanceSuggestion(row) {
  if (row.status === 'underweight') {
    return `Aportar ${formatCurrency(Math.abs(row.gapAmount))}`;
  }
  if (row.status === 'overweight') {
    return `Acima (+${row.deltaPct.toFixed(0)}%)`;
  }
  return 'Equilibrado';
}

function resolvePositiveTarget(parsed) {
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return 0;
}

export default InvestmentsPanel;
