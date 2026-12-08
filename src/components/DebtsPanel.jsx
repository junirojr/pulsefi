import React, { useState, useMemo } from 'react';
import {
  Plus,
  Users,
  CheckCircle2,
  RotateCcw,
  Trash2,
  Edit3,
  ChevronDown,
  ChevronUp,
  HandCoins,
  CalendarClock,
  Receipt,
} from 'lucide-react';
import {
  calculateFormalDebtProgress,
  calculateInformalDebtBalance,
  resolveEffectiveInstallmentStatus,
} from '../domain/debts';
import { formatCurrency, formatShortDate } from '../domain/formatters';
import { toIsoDate } from '../domain/subscriptions';
import { DebtPayoffSimulatorCard } from './DebtPayoffSimulatorCard';

const DIRECTION_FILTERS = [
  { id: 'all', label: 'Todas' },
  { id: 'owe', label: 'Eu devo' },
  { id: 'owed', label: 'Me devem' },
];

const KIND_FILTERS = [
  { id: 'all', label: 'Todos os tipos' },
  { id: 'formal', label: 'Formal (Parcelas)' },
  { id: 'informal', label: 'Informal (Aberta)' },
];

/**
 * Wave 3 Debts & Counterparties panel:
 * - Consolidated "I owe / Owed to me" summary cards
 * - Per-person counterparty balance cards acting as 1-click filter
 * - Formal installment schedules with 1-click settle (linked to Ledger)
 * - Informal open-account debts with 1-click payment / charge recording
 */
export function DebtsPanel({
  selectedMonth,
  counterparties,
  debts,
  debtInstallments,
  debtEntries,
  counterpartyBalances,
  onOpenAddDebt,
  onOpenAddCounterparty,
  onOpenEditCounterparty,
  onDeleteCounterparty,
  onDeleteDebt,
  onToggleInstallmentPaid,
  onOpenDebtEntryModal,
  onDeleteInformalEntry,
}) {
  const [selectedCounterpartyId, setSelectedCounterpartyId] = useState('ALL');
  const [directionFilter, setDirectionFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [expandedDebtIds, setExpandedDebtIds] = useState(() => new Set());

  const todayIso = toIsoDate(new Date());

  const counterpartyMap = useMemo(() => {
    const map = new Map();
    for (const person of counterparties) {
      map.set(person.id, person);
    }
    return map;
  }, [counterparties]);

  const filteredDebts = useMemo(() => {
    return debts.filter((debt) => {
      if (
        selectedCounterpartyId !== 'ALL' &&
        debt.counterpartyId !== selectedCounterpartyId
      ) {
        return false;
      }
      if (directionFilter !== 'all' && debt.direction !== directionFilter) {
        return false;
      }
      if (kindFilter !== 'all' && debt.kind !== kindFilter) {
        return false;
      }
      return true;
    });
  }, [debts, selectedCounterpartyId, directionFilter, kindFilter]);

  const toggleExpandDebt = (debtId) => {
    setExpandedDebtIds((previous) => {
      const next = new Set(previous);
      if (next.has(debtId)) {
        next.delete(debtId);
        return next;
      }
      next.add(debtId);
      return next;
    });
  };

  const { overall, byCounterparty } = counterpartyBalances;

  return (
    <div className="space-y-4">
      {/* Top KPI Summary + CTAs */}
      <section
        aria-labelledby="debts-summary-heading"
        className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 subtle-ring space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div>
            <h3
              id="debts-summary-heading"
              className="text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <HandCoins className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              Dívidas &amp; Saldo por Pessoa
            </h3>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Parcelas formais entram nos compromissos do mês e criam lançamento no Extrato ao quitar
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAddCounterparty}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-neutral-200 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              Nova Pessoa
            </button>
            <button
              type="button"
              onClick={() => onOpenAddDebt(resolveDefaultCounterparty(selectedCounterpartyId))}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-neutral-200 active:scale-[0.98] text-neutral-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-all shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              Nova Dívida
            </button>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
            <dt className="text-[11px] text-neutral-400">Quanto eu devo</dt>
            <dd className="text-base font-bold font-mono text-rose-400 tabular-nums mt-0.5">
              {formatCurrency(overall.totalOwe)}
            </dd>
          </div>
          <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
            <dt className="text-[11px] text-neutral-400">Quanto me devem</dt>
            <dd className="text-base font-bold font-mono text-emerald-400 tabular-nums mt-0.5">
              {formatCurrency(overall.totalOwed)}
            </dd>
          </div>
          <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
            <dt className="text-[11px] text-neutral-400">Saldo líquido entre pessoas</dt>
            <dd
              className={`text-base font-bold font-mono tabular-nums mt-0.5 ${resolveNetBalanceClass(
                overall.netBalance
              )}`}
            >
              {formatSignedNetBalance(overall.netBalance)}
            </dd>
          </div>
        </dl>
      </section>

      <DebtPayoffSimulatorCard
        debts={debts}
        debtInstallments={debtInstallments}
        debtEntries={debtEntries}
      />

      {/* Counterparty Filter & Balances */}
      {byCounterparty.length > 0 && (
        <section
          aria-labelledby="counterparties-heading"
          className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 subtle-ring space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h4
              id="counterparties-heading"
              className="text-xs font-semibold text-white"
            >
              Saldo por Contraparte ({byCounterparty.length})
            </h4>
            {selectedCounterpartyId !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedCounterpartyId('ALL')}
                className="text-[11px] text-emerald-400 hover:text-emerald-300 underline font-medium"
              >
                Mostrar todas as pessoas
              </button>
            )}
          </div>

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="list">
            {byCounterparty.map((item) => {
              const isSelected = selectedCounterpartyId === item.counterparty.id;
              return (
                <li
                  key={item.counterparty.id}
                  className={`p-3 rounded-lg border transition-colors ${resolveCounterpartyCardClass(
                    isSelected
                  )}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() =>
                        setSelectedCounterpartyId(
                          resolveNextCounterpartyFilter(
                            selectedCounterpartyId,
                            item.counterparty.id
                          )
                        )
                      }
                      className="text-left min-w-0 flex-1"
                    >
                      <p className="text-xs font-semibold text-white truncate">
                        {item.counterparty.name}
                      </p>
                      {item.counterparty.phoneOrPix && (
                        <p className="text-[10px] text-neutral-500 truncate">
                          {item.counterparty.phoneOrPix}
                        </p>
                      )}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenEditCounterparty(item.counterparty)}
                        aria-label={`Editar pessoa ${item.counterparty.name}`}
                        className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCounterparty(item.counterparty)}
                        aria-label={`Excluir pessoa ${item.counterparty.name}`}
                        className="p-1.5 rounded-md text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-mono tabular-nums">
                    <span className="text-neutral-400">
                      Devo: <strong className="text-rose-300">{formatCurrency(item.totalOwe)}</strong>
                    </span>
                    <span className="text-neutral-400">
                      Me deve: <strong className="text-emerald-300">{formatCurrency(item.totalOwed)}</strong>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Filters + Debts List */}
      <section
        aria-labelledby="debts-list-heading"
        className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 subtle-ring space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h4 id="debts-list-heading" className="text-xs font-semibold text-white">
            Dívidas Registradas ({filteredDebts.length})
          </h4>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filtrar por direção"
              className="inline-flex items-center gap-1 bg-neutral-950 p-1 rounded-lg border border-white/[0.08]"
            >
              {DIRECTION_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={directionFilter === filter.id}
                  onClick={() => setDirectionFilter(filter.id)}
                  className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-medium transition-colors ${resolvePillClass(
                    directionFilter === filter.id
                  )}`}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <div
              role="group"
              aria-label="Filtrar por modalidade"
              className="inline-flex items-center gap-1 bg-neutral-950 p-1 rounded-lg border border-white/[0.08]"
            >
              {KIND_FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={kindFilter === filter.id}
                  onClick={() => setKindFilter(filter.id)}
                  className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-medium transition-colors ${resolvePillClass(
                    kindFilter === filter.id
                  )}`}
                >
                  {filter.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredDebts.length === 0 && (
          <div className="py-8 text-center space-y-2 border border-dashed border-white/10 rounded-lg">
            <p className="text-xs font-medium text-neutral-300">
              {resolveEmptyDebtsTitle(debts.length)}
            </p>
            <p className="text-[11px] text-neutral-500 max-w-sm mx-auto">
              {resolveEmptyDebtsDescription(debts.length)}
            </p>
          </div>
        )}

        {filteredDebts.length > 0 && (
          <ul className="space-y-3" role="list">
            {filteredDebts.map((debt) => {
              const counterparty = counterpartyMap.get(debt.counterpartyId) || null;
              const isExpanded = expandedDebtIds.has(debt.id);

              if (debt.kind === 'informal') {
                const entries = debtEntries
                  .filter((entry) => entry.debtId === debt.id)
                  .sort((first, second) =>
                    second.occurredDate.localeCompare(first.occurredDate)
                  );
                const balance = calculateInformalDebtBalance(entries);

                return (
                  <li
                    key={debt.id}
                    className="p-3.5 rounded-lg bg-neutral-950/80 border border-white/[0.08] space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Receipt
                            className="w-3.5 h-3.5 text-amber-400 shrink-0"
                            aria-hidden="true"
                          />
                          <p className="text-xs font-semibold text-white truncate">
                            {debt.title}
                          </p>
                          <DirectionBadge direction={debt.direction} />
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300 border border-white/10">
                            Informal
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-400 mt-0.5">
                          Com <strong className="text-neutral-200">{resolvePersonName(counterparty)}</strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right">
                          <p className="text-[10px] text-neutral-500">Saldo em aberto</p>
                          <p className="text-sm font-bold font-mono text-white tabular-nums">
                            {formatCurrency(balance.openBalance)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteDebt(debt)}
                          aria-label={`Excluir dívida ${debt.title}`}
                          className="p-1.5 rounded-md text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div className="text-neutral-400 font-mono">
                        Cobrado: {formatCurrency(balance.totalCharged)} • Pago:{' '}
                        {formatCurrency(balance.totalPaid)}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenDebtEntryModal(debt, 'payment')}
                          className="min-h-[34px] px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-medium inline-flex items-center gap-1 transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Registrar pagamento
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenDebtEntryModal(debt, 'charge')}
                          className="min-h-[34px] px-2.5 py-1 rounded-md bg-neutral-900 hover:bg-neutral-800 border border-white/10 text-neutral-200 font-medium inline-flex items-center gap-1 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          Cobrança
                        </button>
                      </div>
                    </div>

                    {entries.length > 0 && (
                      <ul className="space-y-1.5 pt-2 border-t border-white/[0.06]" role="list">
                        {entries.slice(0, resolveEntrySliceLimit(isExpanded, entries.length)).map((entry) => (
                          <li
                            key={entry.id}
                            className="flex items-center justify-between gap-2 text-[11px] py-1 px-2 rounded bg-neutral-900/70"
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${resolveEntryBadgeClass(
                                  entry.entryType
                                )}`}
                              >
                                {resolveEntryLabel(entry.entryType)}
                              </span>
                              <span className="text-neutral-400 font-mono">
                                {formatShortDate(entry.occurredDate)}
                              </span>
                              {entry.notes && (
                                <span className="text-neutral-300 truncate">
                                  {entry.notes}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="font-mono font-semibold text-white tabular-nums">
                                {formatCurrency(entry.amount)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onDeleteInformalEntry(entry, debt, counterparty)}
                                aria-label="Remover lançamento"
                                className="p-1 rounded text-neutral-500 hover:text-rose-400 transition-colors"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}

                    {entries.length > 3 && (
                      <button
                        type="button"
                        onClick={() => toggleExpandDebt(debt.id)}
                        className="text-[11px] text-neutral-400 hover:text-white inline-flex items-center gap-1"
                      >
                        {resolveExpandToggleIcon(isExpanded)}
                        {resolveExpandEntriesLabel(isExpanded, entries.length)}
                      </button>
                    )}
                  </li>
                );
              }

              // Formal installment debt
              const installments = debtInstallments
                .filter((item) => item.debtId === debt.id)
                .sort((first, second) => first.installmentNumber - second.installmentNumber);
              const progress = calculateFormalDebtProgress(installments);
              const visibleInstallments = selectVisibleInstallments(
                installments,
                selectedMonth,
                isExpanded
              );
              const progressPercent = computeProgressPercent(
                progress.paidCount,
                progress.totalCount
              );

              return (
                <li
                  key={debt.id}
                  className="p-3.5 rounded-lg bg-neutral-950/80 border border-white/[0.08] space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <CalendarClock
                          className="w-3.5 h-3.5 text-indigo-400 shrink-0"
                          aria-hidden="true"
                        />
                        <p className="text-xs font-semibold text-white truncate">
                          {debt.title}
                        </p>
                        <DirectionBadge direction={debt.direction} />
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/25">
                          {progress.paidCount}/{progress.totalCount} pagas
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        Com <strong className="text-neutral-200">{resolvePersonName(counterparty)}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="text-right">
                        <p className="text-[10px] text-neutral-500">Falta quitar</p>
                        <p className="text-sm font-bold font-mono text-white tabular-nums">
                          {formatCurrency(progress.remainingAmount)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteDebt(debt)}
                        aria-label={`Excluir dívida ${debt.title}`}
                        className="p-1.5 rounded-md text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full h-1.5 rounded-full bg-neutral-900 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>

                  {/* Installments list */}
                  <ul className="space-y-1.5" role="list">
                    {visibleInstallments.map((inst) => {
                      const effectiveStatus = resolveEffectiveInstallmentStatus(
                        inst,
                        todayIso
                      );
                      const isPaid = effectiveStatus === 'paid';
                      const isThisMonth = inst.dueDate.slice(0, 7) === selectedMonth;

                      return (
                        <li
                          key={inst.id}
                          className={`flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-md border text-xs ${resolveInstallmentRowClass(
                            isThisMonth
                          )}`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono text-[11px] font-semibold text-neutral-300 whitespace-nowrap shrink-0">
                              {inst.installmentNumber}/{inst.totalInstallments}
                            </span>
                            <span className="text-[11px] text-neutral-400 font-mono whitespace-nowrap shrink-0">
                              {formatShortDate(inst.dueDate)}
                            </span>
                            <InstallmentStatusBadge status={effectiveStatus} />
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono font-semibold text-white tabular-nums">
                              {formatCurrency(inst.amount)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onToggleInstallmentPaid(inst, debt, counterparty)
                              }
                              aria-label={resolveSettleButtonAria(
                                isPaid,
                                inst,
                                debt.title
                              )}
                              className={`min-h-[32px] px-2.5 py-1 rounded-md text-[11px] font-medium inline-flex items-center gap-1 transition-colors ${resolveSettleButtonClass(
                                isPaid
                              )}`}
                            >
                              {resolveSettleButtonIcon(isPaid)}
                              {resolveSettleButtonLabel(isPaid)}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {installments.length > visibleInstallments.length && !isExpanded && (
                    <button
                      type="button"
                      onClick={() => toggleExpandDebt(debt.id)}
                      className="text-[11px] text-neutral-400 hover:text-white inline-flex items-center gap-1"
                    >
                      <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      Ver todas as {installments.length} parcelas
                    </button>
                  )}

                  {isExpanded && installments.length > 4 && (
                    <button
                      type="button"
                      onClick={() => toggleExpandDebt(debt.id)}
                      className="text-[11px] text-neutral-400 hover:text-white inline-flex items-center gap-1"
                    >
                      <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      Recolher parcelas
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

export default DebtsPanel;

function DirectionBadge({ direction }) {
  if (direction === 'owed') {
    return (
      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
        Me devem
      </span>
    );
  }
  return (
    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/25">
      Eu devo
    </span>
  );
}

function InstallmentStatusBadge({ status }) {
  if (status === 'paid') {
    return (
      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">
        Quitada
      </span>
    );
  }
  if (status === 'overdue') {
    return (
      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300">
        Vencida
      </span>
    );
  }
  return (
    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300">
      Pendente
    </span>
  );
}

function selectVisibleInstallments(installments, selectedMonth, isExpanded) {
  if (isExpanded || installments.length <= 4) return installments;

  const prioritized = installments.filter((item) => {
    const isMonthMatch = item.dueDate.slice(0, 7) === selectedMonth;
    const isPending = item.status !== 'paid';
    return isMonthMatch || isPending;
  });

  if (prioritized.length === 0) return installments.slice(0, 3);
  return prioritized.slice(0, 4);
}

function resolveDefaultCounterparty(selectedCounterpartyId) {
  if (selectedCounterpartyId === 'ALL') return '';
  return selectedCounterpartyId;
}

function resolveNextCounterpartyFilter(currentId, clickedId) {
  if (currentId === clickedId) return 'ALL';
  return clickedId;
}

function resolveCounterpartyCardClass(isSelected) {
  if (isSelected) {
    return 'bg-emerald-500/10 border-emerald-500/40';
  }
  return 'bg-neutral-950/70 border-white/[0.06] hover:border-white/[0.14]';
}

function resolveNetBalanceClass(balance) {
  if (balance > 0) return 'text-emerald-400';
  if (balance < 0) return 'text-rose-400';
  return 'text-neutral-200';
}

function formatSignedNetBalance(amount) {
  if (amount > 0) return `+${formatCurrency(amount)}`;
  if (amount < 0) return `-${formatCurrency(Math.abs(amount))}`;
  return formatCurrency(0);
}

function resolvePillClass(isSelected) {
  if (isSelected) return 'bg-white text-neutral-950 shadow-sm';
  return 'text-neutral-400 hover:text-white';
}

function resolveEmptyDebtsTitle(totalCount) {
  if (totalCount === 0) return 'Nenhuma dívida registrada ainda';
  return 'Nenhuma dívida encontrada para estes filtros';
}

function resolveEmptyDebtsDescription(totalCount) {
  if (totalCount === 0) {
    return 'Cadastre dívidas parceladas (ex: 12x) ou contas informais com amigos/familiares para acompanhar o saldo por pessoa.';
  }
  return 'Altere os filtros de pessoa, direção ou modalidade para ver outros acordos.';
}

function resolvePersonName(counterparty) {
  if (counterparty && counterparty.name) return counterparty.name;
  return 'Pessoa removida';
}

function resolveEntrySliceLimit(isExpanded, totalLength) {
  if (isExpanded) return totalLength;
  return 3;
}

function resolveEntryBadgeClass(entryType) {
  if (entryType === 'payment') return 'bg-emerald-500/15 text-emerald-300';
  return 'bg-amber-500/15 text-amber-300';
}

function resolveEntryLabel(entryType) {
  if (entryType === 'payment') return 'Pagamento';
  return 'Cobrança';
}

function resolveExpandToggleIcon(isExpanded) {
  if (isExpanded) return <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />;
  return <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />;
}

function resolveExpandEntriesLabel(isExpanded, totalLength) {
  if (isExpanded) return 'Recolher lançamentos';
  return `Ver todos os ${totalLength} lançamentos`;
}

function computeProgressPercent(paidCount, totalCount) {
  if (totalCount <= 0) return 0;
  return Math.round((paidCount / totalCount) * 100);
}

function resolveInstallmentRowClass(isThisMonth) {
  if (isThisMonth) return 'bg-indigo-500/10 border-indigo-500/25';
  return 'bg-neutral-900/60 border-white/[0.06]';
}

function resolveSettleButtonClass(isPaid) {
  if (isPaid) {
    return 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300';
  }
  return 'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300';
}

function resolveSettleButtonIcon(isPaid) {
  if (isPaid) return <RotateCcw className="w-3 h-3" aria-hidden="true" />;
  return <CheckCircle2 className="w-3 h-3" aria-hidden="true" />;
}

function resolveSettleButtonLabel(isPaid) {
  if (isPaid) return 'Reabrir';
  return 'Quitar';
}

function resolveSettleButtonAria(isPaid, inst, debtTitle) {
  if (isPaid) {
    return `Reabrir parcela ${inst.installmentNumber}/${inst.totalInstallments} de ${debtTitle}`;
  }
  return `Quitar parcela ${inst.installmentNumber}/${inst.totalInstallments} de ${debtTitle}`;
}
