import React, { useState, useMemo } from 'react';
import { Flame, Snowflake, Zap } from 'lucide-react';
import { simulateDebtPayoff } from '../domain/debtPayoffSimulator';
import { formatCurrency } from '../domain/formatters';

/**
 * Interactive payoff simulator comparing Snowball vs. Avalanche strategies
 * when applying an extra monthly payment toward active debts.
 */
export function DebtPayoffSimulatorCard({
  debts,
  debtInstallments,
  debtEntries,
}) {
  const [strategy, setStrategy] = useState('snowball');
  const [extraMonthly, setExtraMonthly] = useState(300);

  const simulation = useMemo(
    () =>
      simulateDebtPayoff({
        debts,
        debtInstallments,
        debtEntries,
        extraMonthlyPayment: extraMonthly,
        strategy,
      }),
    [debts, debtInstallments, debtEntries, extraMonthly, strategy]
  );

  if (!simulation.hasActiveDebts) return null;

  return (
    <div className="bg-neutral-900/60 border border-white/[0.06] rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400" aria-hidden="true" />
            Simulador de Quitação Acelerada
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5">
            Veja quantos meses você antecipa ao adicionar um aporte extra mensal.
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-neutral-950 p-1 border border-white/[0.07]">
          <button
            type="button"
            onClick={() => setStrategy('snowball')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-colors ${resolveStrategyBtnClass(
              strategy === 'snowball'
            )}`}
          >
            <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
            Bola de Neve
          </button>
          <button
            type="button"
            onClick={() => setStrategy('avalanche')}
            className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 transition-colors ${resolveStrategyBtnClass(
              strategy === 'avalanche'
            )}`}
          >
            <Flame className="w-3.5 h-3.5" aria-hidden="true" />
            Avalanche
          </button>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-neutral-400">Aporte extra mensal</span>
          <span className="font-mono font-semibold text-emerald-400">
            + {formatCurrency(extraMonthly)}/mês
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="3000"
          step="50"
          value={extraMonthly}
          onChange={(event) => setExtraMonthly(Number(event.target.value))}
          aria-label="Aporte extra mensal para quitação"
          className="w-full accent-emerald-500 cursor-pointer"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-neutral-950/60 border border-white/[0.05] rounded-lg p-3">
          <p className="text-[11px] text-neutral-500">Prazo Atual</p>
          <p className="text-sm font-semibold text-neutral-200 font-mono mt-0.5">
            {simulation.baselineMonths} meses ({simulation.baselinePayoffDate})
          </p>
        </div>
        <div className="bg-neutral-950/60 border border-white/[0.05] rounded-lg p-3">
          <p className="text-[11px] text-neutral-500">Com Aporte Extra</p>
          <p className="text-sm font-semibold text-emerald-400 font-mono mt-0.5">
            {simulation.acceleratedMonths} meses ({simulation.acceleratedPayoffDate})
          </p>
        </div>
        <div className="bg-neutral-950/60 border border-white/[0.05] rounded-lg p-3">
          <p className="text-[11px] text-neutral-500">Tempo Antecipado</p>
          <p className="text-sm font-semibold text-amber-400 font-mono mt-0.5">
            {simulation.monthsSaved} meses ganhos
          </p>
        </div>
      </div>

      {simulation.payoffOrder.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-neutral-400 uppercase tracking-wider">
            Ordem sugerida de quitação
          </p>
          <div className="space-y-1">
            {simulation.payoffOrder.slice(0, 5).map((item, index) => (
              <div
                key={item.id}
                className="flex items-center justify-between text-xs bg-neutral-950/40 px-3 py-1.5 rounded-md border border-white/[0.04]"
              >
                <span className="text-neutral-200 truncate">
                  {index + 1}. {item.title}
                </span>
                <span className="text-neutral-400 font-mono shrink-0 ml-2">
                  mês {item.paidOffAtMonth} ({item.payoffDate})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function resolveStrategyBtnClass(isActive) {
  if (isActive) return 'bg-white text-neutral-950';
  return 'text-neutral-400 hover:text-white';
}
