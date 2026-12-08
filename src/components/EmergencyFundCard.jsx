import React, { useState, useMemo } from 'react';
import { ShieldCheck } from 'lucide-react';
import { calculateEmergencyFundMetrics } from '../domain/emergencyFund';
import { formatCurrency } from '../domain/formatters';

const TARGET_MONTH_OPTIONS = [3, 6, 12];

/**
 * Emergency Fund Thermometer showing how many months of real living costs
 * are currently covered by liquid bank balances + liquid fixed income.
 */
export function EmergencyFundCard({
  bankAccounts,
  investments,
  transactions,
  payableBills,
  monthlySubscriptionsBrl,
  selectedMonth,
}) {
  const [targetMonths, setTargetMonths] = useState(6);

  const metrics = useMemo(
    () =>
      calculateEmergencyFundMetrics({
        bankAccounts,
        investments,
        transactions,
        payableBills,
        monthlySubscriptionsBrl,
        selectedMonth,
        targetMonths,
      }),
    [
      bankAccounts,
      investments,
      transactions,
      payableBills,
      monthlySubscriptionsBrl,
      selectedMonth,
      targetMonths,
    ]
  );

  const barTone = resolveBarTone(metrics.status);

  return (
    <div className="bg-neutral-900/60 border border-white/[0.06] rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            Termômetro da Reserva de Emergência
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5">
            Caixa + Renda Fixa líquida vs. custo mensal médio ({formatCurrency(metrics.monthlyBurn)}/mês).
          </p>
        </div>
        <div className="inline-flex rounded-lg bg-neutral-950 p-1 border border-white/[0.07]">
          {TARGET_MONTH_OPTIONS.map((months) => (
            <button
              key={months}
              type="button"
              onClick={() => setTargetMonths(months)}
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${resolveTargetBtnClass(
                targetMonths === months
              )}`}
            >
              {months}m
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-lg font-bold font-mono text-white tabular-nums">
            {metrics.monthsCovered.toFixed(1)} de {metrics.targetMonths} meses
          </span>
          <span className="text-xs font-mono text-neutral-400 tabular-nums">
            {formatCurrency(metrics.totalReserve)} / {formatCurrency(metrics.targetAmount)}
          </span>
        </div>
        <div className="h-2.5 bg-neutral-800 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${barTone}`}
            style={{ width: `${metrics.progressPercent}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-400">
          <span>
            Caixa líquido: <strong className="font-mono text-neutral-200">{formatCurrency(metrics.liquidCash)}</strong> •
            Renda Fixa: <strong className="font-mono text-neutral-200">{formatCurrency(metrics.liquidInvestments)}</strong>
          </span>
          <span>
            {resolveShortfallText(metrics.shortfall)}
          </span>
        </div>
      </div>
    </div>
  );
}

function resolveBarTone(status) {
  if (status === 'secure') return 'bg-emerald-500';
  if (status === 'building') return 'bg-amber-400';
  return 'bg-rose-500';
}

function resolveTargetBtnClass(isSelected) {
  if (isSelected) return 'bg-white text-neutral-950';
  return 'text-neutral-400 hover:text-white';
}

function resolveShortfallText(shortfall) {
  if (shortfall <= 0) return 'Meta da reserva atingida!';
  return `Faltam ${formatCurrency(shortfall)} para a meta`;
}
