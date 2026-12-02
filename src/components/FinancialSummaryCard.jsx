import React from 'react';
import { Calendar, TrendingUp } from 'lucide-react';
import { formatCurrency, formatRateBR } from '../domain/formatters';

/**
 * Card principal de KPIs: Total Mensal Projetado, Compromisso Anual e Ticket Médio.
 */
export function FinancialSummaryCard({
  metrics,
  activeWorkspace,
  usdRate,
  onAdjustRate,
}) {
  return (
    <div className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-5 subtle-ring">
      <div className="flex items-center justify-between pb-3.5 border-b border-white/[0.06]">
        <div>
          <p className="text-[11px] sm:text-xs font-medium uppercase sm:normal-case tracking-wider sm:tracking-normal text-neutral-400">
            Total Mensal Projetado
          </p>
          <div className="flex items-baseline gap-1 mt-1">
            <h2 className="text-2xl font-semibold tracking-tight text-white tabular-nums font-display">
              {formatCurrency(metrics.monthlyTotal)}
            </h2>
            <span className="text-xs text-neutral-500">/mês</span>
          </div>
        </div>
        <div className="text-right">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full sm:rounded text-[11px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            {activeWorkspace === 'ALL' ? 'Ativo' : activeWorkspace}
          </span>
          <p className="text-[11px] text-neutral-500 mt-1 tabular-nums">
            {metrics.count}{' '}
            {metrics.count === 1 ? 'assinatura' : 'assinaturas'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 pt-3.5">
        <div className="bg-neutral-950/50 sm:bg-transparent rounded-lg p-2.5 sm:p-0 border border-white/[0.04] sm:border-0">
          <span className="text-[11px] text-neutral-500 flex items-center gap-1">
            <Calendar className="w-3 h-3 text-neutral-500 sm:hidden" />
            Compromisso Anual
          </span>
          <span className="text-sm font-semibold text-neutral-200 tabular-nums mt-0.5 block">
            {formatCurrency(metrics.annualTotal)}
          </span>
          <span className="text-[10px] text-neutral-500 sm:hidden">
            12 meses projetados
          </span>
        </div>

        <div className="bg-neutral-950/50 sm:bg-transparent rounded-lg p-2.5 sm:p-0 border border-white/[0.04] sm:border-0">
          <span className="text-[11px] text-neutral-500 flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-neutral-500 sm:hidden" />
            Ticket Médio
          </span>
          <span className="text-sm font-semibold text-neutral-200 tabular-nums mt-0.5 block">
            {formatCurrency(metrics.average)}
          </span>
          <span className="text-[10px] text-neutral-500 sm:hidden">
            por serviço ativo
          </span>
        </div>
      </div>

      {metrics.usdCount > 0 && (
        <div className="mt-3 pt-2.5 border-t border-white/[0.05] flex items-center justify-between text-[11px] text-neutral-400">
          <span>
            {metrics.usdCount} em dólar (US$ 1 = R$ {formatRateBR(usdRate)})
          </span>
          <button
            onClick={onAdjustRate}
            className="text-emerald-400 hover:text-emerald-300 font-medium"
          >
            Ajustar
          </button>
        </div>
      )}
    </div>
  );
}
