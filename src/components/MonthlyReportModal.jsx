import React, { useEffect } from 'react';
import { X, Download, Printer, FileText } from 'lucide-react';
import { formatCurrency } from '../domain/formatters';

/**
 * Accessible Wave 5 modal displaying the selected month's consolidated report
 * with CSV export and client-side PDF/print via window.print().
 */
export function MonthlyReportModal({
  isOpen,
  snapshot,
  onExportCsv,
  onClose,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !snapshot) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="monthly-report-title"
      onClick={(clickEvent) => {
        if (clickEvent.target === clickEvent.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-3xl bg-neutral-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center text-indigo-400">
              <FileText className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="monthly-report-title"
                className="text-sm font-semibold text-white"
              >
                Relatório Mensal — {snapshot.monthLabel}
              </h2>
              <p className="text-[11px] text-neutral-400">
                Sobra Prevista, Previsto vs. Realizado, Dívidas e Metas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onExportCsv(snapshot)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-neutral-200 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-neutral-200 text-neutral-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Imprimir / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar relatório mensal"
              className="min-h-[36px] min-w-[36px] rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          id="monthly-report-printable"
          className="p-5 overflow-y-auto space-y-5 text-xs"
        >
          {/* Summary Grid */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-neutral-300 uppercase tracking-wider">
              Resumo do Mês ({snapshot.monthLabel})
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <SummaryCell
                label="Renda Prevista"
                value={formatCurrency(snapshot.surplus.expectedIncome)}
              />
              <SummaryCell
                label="Sobra Prevista"
                value={formatCurrency(snapshot.surplus.projectedSurplus)}
              />
              <SummaryCell
                label="Entradas Realizadas"
                value={formatCurrency(snapshot.ledger.totalIncome)}
              />
              <SummaryCell
                label="Saídas Realizadas"
                value={formatCurrency(snapshot.ledger.totalExpense)}
              />
            </div>
            {snapshot.investments && snapshot.investments.totalCurrentValue > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                <SummaryCell
                  label="Patrimônio Investido"
                  value={formatCurrency(snapshot.investments.totalCurrentValue)}
                />
                <SummaryCell
                  label="Total Aportado"
                  value={formatCurrency(snapshot.investments.totalInvested)}
                />
                <SummaryCell
                  label="Rentabilidade"
                  value={formatCurrency(snapshot.investments.totalReturnAmount)}
                />
              </div>
            )}
          </section>

          {/* Planned vs Actual */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-neutral-300 uppercase tracking-wider">
              Previsto vs. Realizado por Categoria
            </h3>
            {snapshot.categories.length === 0 && (
              <p className="text-neutral-500">
                Nenhuma categoria movimentada neste mês.
              </p>
            )}
            {snapshot.categories.length > 0 && (
              <>
                <ul className="space-y-2 sm:hidden print:hidden" role="list">
                  {snapshot.categories.map((cat) => (
                    <li
                      key={cat.category}
                      className="p-3 rounded-xl bg-neutral-950/70 border border-white/[0.06] space-y-1"
                    >
                      <p className="font-medium text-white truncate">{cat.category}</p>
                      <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                        <div>
                          <span className="block text-[10px] text-neutral-400 font-sans">Previsto</span>
                          <span>{formatCurrency(cat.planned)}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-neutral-400 font-sans">Realizado</span>
                          <span>{formatCurrency(cat.actual)}</span>
                        </div>
                        <div className="text-right">
                          <span className="block text-[10px] text-neutral-400 font-sans">Diferença</span>
                          <span>{formatCurrency(cat.variance)}</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="hidden sm:block print:block overflow-x-auto border border-white/[0.08] rounded-xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-[11px] text-neutral-400">
                        <th className="py-2 px-3 whitespace-nowrap">Categoria</th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">Previsto</th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">Realizado</th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">Diferença</th>
                      </tr>
                    </thead>
                    <tbody>
                      {snapshot.categories.map((cat) => (
                        <tr
                          key={cat.category}
                          className="border-b border-white/[0.04] last:border-b-0"
                        >
                          <td className="py-2 px-3 font-medium text-white">
                            {cat.category}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {formatCurrency(cat.planned)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {formatCurrency(cat.actual)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {formatCurrency(cat.variance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {/* Debts by Counterparty */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-neutral-300 uppercase tracking-wider">
              Saldo por Pessoa (Dívidas)
            </h3>
            {snapshot.debts.length === 0 && (
              <p className="text-neutral-500">
                Nenhum saldo em aberto com contrapartes.
              </p>
            )}
            {snapshot.debts.length > 0 && (
              <>
                <ul className="space-y-2 sm:hidden print:hidden" role="list">
                  {snapshot.debts.map((debt) => (
                    <li
                      key={debt.id || debt.name}
                      className="p-3 rounded-xl bg-neutral-950/70 border border-white/[0.06] space-y-1"
                    >
                      <p className="font-medium text-white truncate">{debt.name}</p>
                      <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                        <div>
                          <span className="block text-[10px] text-neutral-400 font-sans">Eu devo</span>
                          <span>{formatCurrency(debt.totalOwe)}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-neutral-400 font-sans">Me devem</span>
                          <span>{formatCurrency(debt.totalOwed)}</span>
                        </div>
                        <div className="text-right">
                          <span className="block text-[10px] text-neutral-400 font-sans">Líquido</span>
                          <span>{formatCurrency(debt.netBalance)}</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="hidden sm:block print:block overflow-x-auto border border-white/[0.08] rounded-xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-[11px] text-neutral-400">
                        <th className="py-2 px-3 whitespace-nowrap">Pessoa</th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">Eu devo</th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">Me devem</th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">Saldo Líquido</th>
                      </tr>
                    </thead>
                    <tbody>
                      {snapshot.debts.map((debt) => (
                        <tr
                          key={debt.id || debt.name}
                          className="border-b border-white/[0.04] last:border-b-0"
                        >
                          <td className="py-2 px-3 font-medium text-white">
                            {debt.name}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {formatCurrency(debt.totalOwe)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {formatCurrency(debt.totalOwed)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {formatCurrency(debt.netBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {/* Goals */}
          <section className="space-y-2">
            <h3 className="text-xs font-semibold text-neutral-300 uppercase tracking-wider">
              Metas &amp; Reserva ({formatCurrency(snapshot.goals.totalSaved)} /{' '}
              {formatCurrency(snapshot.goals.totalTarget)})
            </h3>
            {snapshot.goals.items.length === 0 && (
              <p className="text-neutral-500">Nenhuma meta cadastrada.</p>
            )}
            {snapshot.goals.items.length > 0 && (
              <>
                <ul className="space-y-2 sm:hidden print:hidden" role="list">
                  {snapshot.goals.items.map((goal) => (
                    <li
                      key={goal.id || goal.name}
                      className="p-3 rounded-xl bg-neutral-950/70 border border-white/[0.06] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-medium text-white truncate">{goal.name}</p>
                        <span className="text-[10px] text-neutral-400 shrink-0">{goal.kind}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums">
                        <div>
                          <span className="block text-[10px] text-neutral-400 font-sans">Guardado</span>
                          <span>{formatCurrency(goal.currentAmount)}</span>
                        </div>
                        <div>
                          <span className="block text-[10px] text-neutral-400 font-sans">Alvo</span>
                          <span>{formatCurrency(goal.targetAmount)}</span>
                        </div>
                        <div className="text-right">
                          <span className="block text-[10px] text-neutral-400 font-sans">Progresso</span>
                          <span>{goal.progressPct.toFixed(0)}%</span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="hidden sm:block print:block overflow-x-auto border border-white/[0.08] rounded-xl">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/[0.08] text-[11px] text-neutral-400">
                        <th className="py-2 px-3 whitespace-nowrap">Meta</th>
                        <th className="py-2 px-3 whitespace-nowrap">Tipo</th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">Guardado</th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">Alvo</th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">Progresso</th>
                      </tr>
                    </thead>
                    <tbody>
                      {snapshot.goals.items.map((goal) => (
                        <tr
                          key={goal.id || goal.name}
                          className="border-b border-white/[0.04] last:border-b-0"
                        >
                          <td className="py-2 px-3 font-medium text-white">
                            {goal.name}
                          </td>
                          <td className="py-2 px-3 text-neutral-300">{goal.kind}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {formatCurrency(goal.currentAmount)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {formatCurrency(goal.targetAmount)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums">
                            {goal.progressPct.toFixed(0)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

function SummaryCell({ label, value }) {
  return (
    <div className="p-3 rounded-xl bg-neutral-950/70 border border-white/[0.06]">
      <p className="text-[11px] text-neutral-400">{label}</p>
      <p className="text-sm font-semibold font-mono text-white tabular-nums mt-0.5">
        {value}
      </p>
    </div>
  );
}

export default MonthlyReportModal;
