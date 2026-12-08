import React from 'react';
import { TrendingUp, TrendingDown, BarChart3 } from 'lucide-react';
import { formatCurrency } from '../domain/formatters';

/**
 * Displays Month-over-Month category spending deltas (biggest increases and savings).
 */
export function MonthlyComparisonCard({ comparison }) {
  if (!comparison?.hasComparisonData) return null;

  const overallTone = resolveOverallTone(comparison.overallDiff);

  return (
    <div className="bg-neutral-900/60 border border-white/[0.06] rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-sky-400" aria-hidden="true" />
            Variação vs. Mês Anterior ({comparison.previousMonth} → {comparison.selectedMonth})
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5">
            Onde você gastou mais e onde economizou no extrato.
          </p>
        </div>
        <div className={`text-xs font-mono font-semibold px-2.5 py-1 rounded-lg border ${overallTone}`}>
          {formatSignedPercent(comparison.overallPercent)} ({formatSignedCurrency(comparison.overallDiff)})
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {comparison.topIncreases.length > 0 && (
          <div className="bg-neutral-950/60 border border-rose-500/15 rounded-lg p-3 space-y-2">
            <p className="text-[11px] font-semibold text-rose-400 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
              Maiores altas
            </p>
            {comparison.topIncreases.map((item) => (
              <div key={item.category} className="flex items-center justify-between text-xs gap-2">
                <span className="text-neutral-200 truncate">{item.category}</span>
                <span className="font-mono text-rose-400 shrink-0">
                  +{formatCurrency(item.diff)} ({formatSignedPercent(item.percentChange)})
                </span>
              </div>
            ))}
          </div>
        )}

        {comparison.topSavings.length > 0 && (
          <div className="bg-neutral-950/60 border border-emerald-500/15 rounded-lg p-3 space-y-2">
            <p className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1">
              <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
              Maiores economias
            </p>
            {comparison.topSavings.map((item) => (
              <div key={item.category} className="flex items-center justify-between text-xs gap-2">
                <span className="text-neutral-200 truncate">{item.category}</span>
                <span className="font-mono text-emerald-400 shrink-0">
                  -{formatCurrency(Math.abs(item.diff))} ({formatSignedPercent(item.percentChange)})
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function resolveOverallTone(diff) {
  if (diff > 0) return 'text-rose-300 bg-rose-500/10 border-rose-500/25';
  return 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25';
}

function formatSignedPercent(value) {
  if (value > 0) return `+${value.toFixed(1)}%`;
  return `${value.toFixed(1)}%`;
}

function formatSignedCurrency(value) {
  if (value > 0) return `+${formatCurrency(value)}`;
  if (value < 0) return `-${formatCurrency(Math.abs(value))}`;
  return formatCurrency(0);
}
