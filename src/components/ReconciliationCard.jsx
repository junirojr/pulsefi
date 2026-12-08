import React from 'react';
import { Link2, CheckCircle2 } from 'lucide-react';
import { formatCurrency, formatShortDate } from '../domain/formatters';

/**
 * Displays detected reconciliation matches between unlinked ledger expenses
 * and pending bills or debt installments with 1-click settlement.
 */
export function ReconciliationCard({ matches, onReconcileMatch }) {
  if (!Array.isArray(matches) || matches.length === 0) return null;

  return (
    <div className="bg-emerald-500/[0.06] border border-emerald-500/25 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            Conciliação Automática ({matches.length})
          </h4>
          <p className="text-[11px] text-neutral-400 mt-0.5">
            Encontramos lançamentos no extrato que batem com contas ou parcelas em aberto.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {matches.slice(0, 5).map((match) => (
          <div
            key={match.id}
            className="flex flex-wrap items-center justify-between gap-2 bg-neutral-950/70 border border-white/[0.06] rounded-lg px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-white truncate">
                {match.targetLabel}
              </p>
              <p className="text-[11px] text-neutral-400 truncate">
                Extrato: “{match.transaction.description}” ({formatShortDate(match.transaction.occurredDate)}) •{' '}
                <span className="font-mono text-emerald-300">
                  {formatCurrency(match.transaction.amount)}
                </span>{' '}
                • {match.confidence}% match
              </p>
            </div>
            <button
              type="button"
              onClick={() => onReconcileMatch(match)}
              className="min-h-[32px] inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-[11px] shrink-0 transition-colors"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Dar baixa
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
