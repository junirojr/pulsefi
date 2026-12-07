import React from 'react';
import {
  Plus,
  CheckCircle2,
  Circle,
  Edit3,
  Trash2,
  Repeat,
  ArrowUpCircle,
  ArrowDownCircle,
  Copy,
} from 'lucide-react';
import { formatCurrency, formatShortDate } from '../domain/formatters';

/**
 * Monthly Cashflow Manager: side-by-side Expected Incomes and Payable Bills
 * with 1-click settlement toggles and recurring month cloning.
 */
export function MonthlyCashflowPanel({
  monthIncomes,
  monthBills,
  previousMonthRecurringCount,
  onAddIncome,
  onEditIncome,
  onDeleteIncome,
  onToggleIncomeReceived,
  onAddBill,
  onEditBill,
  onDeleteBill,
  onToggleBillPaid,
  onRepeatPreviousRecurring,
}) {
  const showRepeatBanner =
    previousMonthRecurringCount > 0 &&
    monthIncomes.length === 0 &&
    monthBills.length === 0;

  return (
    <div className="space-y-4">
      {showRepeatBanner && (
        <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-indigo-100">
            <Copy className="w-4 h-4 text-indigo-300 shrink-0" aria-hidden="true" />
            <span>
              Existem <strong>{previousMonthRecurringCount}</strong> itens recorrentes no mês anterior. Deseja copiá-los para este mês?
            </span>
          </div>
          <button
            type="button"
            onClick={onRepeatPreviousRecurring}
            className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs shrink-0 transition-colors"
          >
            Repetir recorrentes do mês anterior
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Expected Incomes Column */}
        <section
          aria-labelledby="expected-incomes-heading"
          className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 subtle-ring space-y-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <ArrowUpCircle className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <h3
                id="expected-incomes-heading"
                className="text-xs font-semibold text-white"
              >
                Receitas Esperadas ({monthIncomes.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={onAddIncome}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              Adicionar
            </button>
          </div>

          {monthIncomes.length === 0 && (
            <p className="text-xs text-neutral-500 py-4 text-center">
              Nenhuma receita cadastrada neste mês.
            </p>
          )}

          {monthIncomes.length > 0 && (
            <ul className="space-y-2" role="list">
              {monthIncomes.map((income) => {
                const isReceived = income.status === 'received';
                const rowClass = resolveSettledRowClass(isReceived);

                return (
                  <li
                    key={income.id}
                    className={`p-3 rounded-lg bg-neutral-950/80 border border-white/[0.06] flex items-center justify-between gap-2.5 transition-all ${rowClass}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        aria-pressed={isReceived}
                        aria-label={resolveIncomeToggleAria(income.description, isReceived)}
                        title={resolveIncomeToggleTitle(isReceived)}
                        onClick={() => onToggleIncomeReceived(income)}
                        className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 p-1 rounded-md text-emerald-400 hover:bg-emerald-500/10 flex items-center justify-center shrink-0 transition-colors"
                      >
                        <StatusCheckIcon isDone={isReceived} />
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-semibold text-white truncate">
                            {income.description}
                          </p>
                          {income.isRecurring && (
                            <Repeat
                              className="w-3 h-3 text-neutral-500 shrink-0"
                              title="Recorrente mensal"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <p className="text-[10px] text-neutral-500 flex flex-wrap items-center gap-x-1">
                          <span className="truncate max-w-[110px] sm:max-w-none">{income.fundingSource}</span>
                          <span>•</span>
                          <span className="whitespace-nowrap">{formatShortDate(income.expectedDate)}</span>
                          <span>•</span>
                          <span className={`whitespace-nowrap ${resolveIncomeStatusTextClass(isReceived)}`}>
                            {resolveIncomeStatusLabel(isReceived)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-mono font-semibold text-emerald-400 tabular-nums">
                        +{formatCurrency(income.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditIncome(income)}
                        aria-label={`Editar receita ${income.description}`}
                        className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteIncome(income)}
                        aria-label={`Excluir receita ${income.description}`}
                        className="p-1.5 rounded-md text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Payable Bills Column */}
        <section
          aria-labelledby="payable-bills-heading"
          className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 subtle-ring space-y-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
            <div className="flex items-center gap-2">
              <ArrowDownCircle className="w-4 h-4 text-indigo-400" aria-hidden="true" />
              <h3
                id="payable-bills-heading"
                className="text-xs font-semibold text-white"
              >
                Contas a Pagar ({monthBills.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={onAddBill}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-indigo-300 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              Adicionar
            </button>
          </div>

          {monthBills.length === 0 && (
            <p className="text-xs text-neutral-500 py-4 text-center">
              Nenhuma conta avulsa ou fixa cadastrada neste mês.
            </p>
          )}

          {monthBills.length > 0 && (
            <ul className="space-y-2" role="list">
              {monthBills.map((bill) => {
                const isPaid = bill.effectiveStatus === 'paid';
                const isOverdue = bill.effectiveStatus === 'overdue';
                const rowClass = resolveSettledRowClass(isPaid);
                const borderClass = resolveBillBorderClass(isOverdue);

                return (
                  <li
                    key={bill.id}
                    className={`p-3 rounded-lg bg-neutral-950/80 border flex items-center justify-between gap-2.5 transition-all ${borderClass} ${rowClass}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        aria-pressed={isPaid}
                        aria-label={resolveBillToggleAria(bill.name, isPaid)}
                        title={resolveBillToggleTitle(isPaid)}
                        onClick={() => onToggleBillPaid(bill)}
                        className="min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 p-1 rounded-md text-indigo-400 hover:bg-indigo-500/10 flex items-center justify-center shrink-0 transition-colors"
                      >
                        <StatusCheckIcon isDone={isPaid} />
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="text-xs font-semibold text-white truncate">
                            {bill.name}
                          </p>
                          {isOverdue && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                              Vencida
                            </span>
                          )}
                          {bill.isRecurring && (
                            <Repeat
                              className="w-3 h-3 text-neutral-500 shrink-0"
                              title="Conta fixa recorrente"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <p className="text-[10px] text-neutral-500 flex flex-wrap items-center gap-x-1">
                          <span className="truncate max-w-[110px] sm:max-w-none">{bill.category}</span>
                          <span>•</span>
                          <span className="whitespace-nowrap">{formatShortDate(bill.dueDate)}</span>
                          <span>•</span>
                          <span className={`whitespace-nowrap ${resolveBillStatusTextClass(bill.effectiveStatus)}`}>
                            {resolveBillStatusLabel(bill.effectiveStatus)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-mono font-semibold text-white tabular-nums">
                        {formatCurrency(bill.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEditBill(bill)}
                        aria-label={`Editar conta ${bill.name}`}
                        className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBill(bill)}
                        aria-label={`Excluir conta ${bill.name}`}
                        className="p-1.5 rounded-md text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default MonthlyCashflowPanel;

function StatusCheckIcon({ isDone }) {
  if (isDone) {
    return <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />;
  }
  return <Circle className="w-4 h-4 text-neutral-500" aria-hidden="true" />;
}

function resolveSettledRowClass(isDone) {
  if (isDone) return 'opacity-70';
  return '';
}

function resolveBillBorderClass(isOverdue) {
  if (isOverdue) return 'border-rose-500/40';
  return 'border-white/[0.06]';
}

function resolveIncomeToggleAria(description, isReceived) {
  if (isReceived) return `Voltar receita ${description} para prevista`;
  return `Marcar receita ${description} como recebida`;
}

function resolveIncomeToggleTitle(isReceived) {
  if (isReceived) return 'Voltar para prevista';
  return 'Marcar como recebida';
}

function resolveIncomeStatusLabel(isReceived) {
  if (isReceived) return 'Recebida';
  return 'Prevista';
}

function resolveIncomeStatusTextClass(isReceived) {
  if (isReceived) return 'text-emerald-400';
  return 'text-neutral-400';
}

function resolveBillToggleAria(name, isPaid) {
  if (isPaid) return `Reabrir conta ${name}`;
  return `Marcar conta ${name} como paga`;
}

function resolveBillToggleTitle(isPaid) {
  if (isPaid) return 'Reabrir conta';
  return 'Marcar como paga';
}

function resolveBillStatusLabel(effectiveStatus) {
  if (effectiveStatus === 'paid') return 'Paga';
  if (effectiveStatus === 'overdue') return 'Vencida';
  return 'Pendente';
}

function resolveBillStatusTextClass(effectiveStatus) {
  if (effectiveStatus === 'paid') return 'text-emerald-400';
  if (effectiveStatus === 'overdue') return 'text-rose-400';
  return 'text-amber-300';
}
