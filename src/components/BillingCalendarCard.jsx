import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  Edit3,
} from 'lucide-react';
import {
  buildUnifiedCalendarMonth,
  parseMonthKey,
} from '../domain/monthlyCashflow';
import { formatCurrency } from '../domain/formatters';

const WEEKDAY_HEADERS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];
const EVENT_FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'income', label: 'Receitas' },
  { id: 'bill', label: 'Contas' },
  { id: 'subscription', label: 'Assinaturas' },
];

/**
 * Unified monthly calendar displaying Expected Incomes, Payable Bills, and Subscriptions
 * with quick type filters and per-day net cashflow summary.
 */
export function BillingCalendarCard({
  selectedMonth,
  onStepMonth,
  subscriptions,
  payableBills = [],
  expectedIncomes = [],
  usdRate,
  onMarkAsPaid,
  onEditSubscription,
  onToggleBillPaid,
  onEditBill,
  onToggleIncomeReceived,
  onEditIncome,
}) {
  const [viewYear, viewMonthNumber] = parseMonthKey(selectedMonth);
  const viewMonthIndex = viewMonthNumber - 1;
  const [selectedDayNumber, setSelectedDayNumber] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all');

  const calendar = useMemo(
    () =>
      buildUnifiedCalendarMonth({
        subscriptions,
        payableBills,
        expectedIncomes,
        year: viewYear,
        monthIndex: viewMonthIndex,
        usdRate,
      }),
    [subscriptions, payableBills, expectedIncomes, viewYear, viewMonthIndex, usdRate]
  );

  const filteredDays = useMemo(() => {
    if (activeFilter === 'all') return calendar.days;
    return calendar.days.map((dayEntry) => {
      const events = dayEntry.events.filter((item) => item.kind === activeFilter);
      let incomeTotalBrl = 0;
      let expenseTotalBrl = 0;
      for (const item of events) {
        if (item.kind === 'income') {
          incomeTotalBrl += item.amountBrl;
          continue;
        }
        expenseTotalBrl += item.amountBrl;
      }
      return {
        ...dayEntry,
        events,
        incomeTotalBrl: Math.round(incomeTotalBrl * 100) / 100,
        expenseTotalBrl: Math.round(expenseTotalBrl * 100) / 100,
        netBrl: Math.round((incomeTotalBrl - expenseTotalBrl) * 100) / 100,
      };
    });
  }, [calendar.days, activeFilter]);

  const monthTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const dayEntry of filteredDays) {
      income += dayEntry.incomeTotalBrl;
      expense += dayEntry.expenseTotalBrl;
    }
    return {
      income: Math.round(income * 100) / 100,
      expense: Math.round(expense * 100) / 100,
    };
  }, [filteredDays]);

  const selectedDayEntry = useMemo(() => {
    if (!selectedDayNumber) return null;
    return filteredDays.find((entry) => entry.day === selectedDayNumber) || null;
  }, [filteredDays, selectedDayNumber]);

  const today = new Date();
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(today.getDate()).padStart(2, '0')}`;

  const handleStep = (delta) => {
    setSelectedDayNumber(null);
    onStepMonth(delta);
  };

  return (
    <section
      aria-labelledby="billing-calendar-heading"
      className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 subtle-ring space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarIcon className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          <div>
            <h3
              id="billing-calendar-heading"
              className="text-xs font-semibold text-white"
            >
              Calendário Unificado — {MONTH_NAMES[viewMonthIndex]} {viewYear}
            </h3>
            <p className="text-[11px] text-neutral-500 font-mono flex flex-wrap items-center gap-x-1.5">
              <span className="whitespace-nowrap">
                Entradas:{' '}
                <span className="text-emerald-400">
                  +{formatCurrency(monthTotals.income)}
                </span>
              </span>
              <span aria-hidden="true">•</span>
              <span className="whitespace-nowrap">
                Saídas:{' '}
                <span className="text-neutral-200">
                  -{formatCurrency(monthTotals.expense)}
                </span>
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="Mês anterior"
            className="min-h-[34px] min-w-[34px] rounded-lg bg-neutral-950 border border-white/[0.08] hover:border-white/20 text-neutral-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label="Próximo mês"
            className="min-h-[34px] min-w-[34px] rounded-lg bg-neutral-950 border border-white/[0.08] hover:border-white/20 text-neutral-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Type filter pills */}
      <div
        role="group"
        aria-label="Filtrar eventos do calendário"
        className="flex flex-wrap items-center gap-1.5"
      >
        {EVENT_FILTERS.map((filterOption) => {
          const isSelected = activeFilter === filterOption.id;
          const pillClass = resolveFilterPillClass(isSelected);
          return (
            <button
              key={filterOption.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setActiveFilter(filterOption.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${pillClass}`}
            >
              {filterOption.label}
            </button>
          );
        })}
      </div>

      {/* Weekday header */}
      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-neutral-500 uppercase tracking-wider">
        {WEEKDAY_HEADERS.map((weekday) => (
          <div key={weekday} className="py-1">
            {weekday}
          </div>
        ))}
      </div>

      {/* Days grid */}
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: calendar.leadingEmptyDays }).map((_, emptyIndex) => (
          <div key={`empty_${emptyIndex}`} className="h-16 sm:h-20 rounded-lg" />
        ))}

        {filteredDays.map((dayEntry) => {
          const hasEvents = dayEntry.events.length > 0;
          const isToday = dayEntry.isoDate === todayIso;
          const isSelected = selectedDayNumber === dayEntry.day;
          const cellClass = resolveCalendarCellClass(isSelected, hasEvents, isToday);

          return (
            <button
              key={dayEntry.isoDate}
              type="button"
              onClick={() => setSelectedDayNumber(dayEntry.day)}
              aria-pressed={isSelected}
              aria-label={`Dia ${dayEntry.day}, ${dayEntry.events.length} evento(s)`}
              className={`h-16 sm:h-20 p-1.5 rounded-lg border text-left flex flex-col justify-between transition-all ${cellClass}`}
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className={`text-[11px] font-mono ${resolveDayNumberClass(isToday)}`}
                >
                  {dayEntry.day}
                </span>
                {hasEvents && (
                  <div className="flex items-center gap-0.5">
                    {dayEntry.incomeTotalBrl > 0 && (
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                    )}
                    {dayEntry.expenseTotalBrl > 0 && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    )}
                  </div>
                )}
              </div>

              {hasEvents && (
                <div className="w-full overflow-hidden space-y-0.5">
                  <div className="flex items-center gap-1 sm:hidden pt-0.5">
                    {dayEntry.incomeTotalBrl > 0 && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-sky-400"
                        aria-hidden="true"
                      />
                    )}
                    {dayEntry.expenseTotalBrl > 0 && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-emerald-400"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  {dayEntry.incomeTotalBrl > 0 && (
                    <p className="hidden sm:block text-[10px] font-mono font-semibold text-sky-300 whitespace-nowrap truncate">
                      +{formatCompactCalendarAmount(dayEntry.incomeTotalBrl)}
                    </p>
                  )}
                  {dayEntry.expenseTotalBrl > 0 && (
                    <p className="hidden sm:block text-[10px] font-mono font-semibold text-emerald-300 whitespace-nowrap truncate">
                      -{formatCompactCalendarAmount(dayEntry.expenseTotalBrl)}
                    </p>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Day Drawer with Net Cashflow */}
      {selectedDayEntry && (
        <div className="p-3.5 rounded-xl bg-neutral-950 border border-white/[0.08] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-white">
              Dia {selectedDayEntry.day} de {MONTH_NAMES[viewMonthIndex]}
            </p>
            <span
              className={`text-xs font-mono font-semibold ${resolveNetTextClass(
                selectedDayEntry.netBrl
              )}`}
            >
              Saldo do dia: {formatSignedMoney(selectedDayEntry.netBrl)}
            </span>
          </div>

          {selectedDayEntry.events.length === 0 && (
            <p className="text-xs text-neutral-500">
              Nenhum lançamento previsto para este dia.
            </p>
          )}

          {selectedDayEntry.events.length > 0 && (
            <ul className="space-y-2" role="list">
              {selectedDayEntry.events.map((eventItem) => (
                <li
                  key={eventItem.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-neutral-900 border border-white/[0.06]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded border ${resolveEventKindBadgeClass(
                          eventItem.kind
                        )}`}
                      >
                        {resolveEventKindLabel(eventItem.kind)}
                      </span>
                      <p className="text-xs font-medium text-white truncate">
                        {eventItem.title}
                      </p>
                    </div>
                    <p className="text-[10px] text-neutral-500 truncate mt-0.5">
                      {eventItem.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-xs font-mono font-semibold ${resolveEventAmountClass(
                        eventItem.kind
                      )}`}
                    >
                      {formatEventAmount(eventItem.kind, eventItem.amountBrl)}
                    </span>

                    <CalendarEventActions
                      eventItem={eventItem}
                      onMarkAsPaid={onMarkAsPaid}
                      onEditSubscription={onEditSubscription}
                      onToggleBillPaid={onToggleBillPaid}
                      onEditBill={onEditBill}
                      onToggleIncomeReceived={onToggleIncomeReceived}
                      onEditIncome={onEditIncome}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

export default BillingCalendarCard;

function CalendarEventActions({
  eventItem,
  onMarkAsPaid,
  onEditSubscription,
  onToggleBillPaid,
  onEditBill,
  onToggleIncomeReceived,
  onEditIncome,
}) {
  if (eventItem.kind === 'subscription') {
    return (
      <>
        <button
          type="button"
          onClick={() => onMarkAsPaid(eventItem.raw)}
          title="Marcar como paga"
          aria-label={`Marcar ${eventItem.title} como paga`}
          className="p-1.5 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 transition-colors"
        >
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onEditSubscription(eventItem.raw)}
          title="Editar"
          aria-label={`Editar ${eventItem.title}`}
          className="p-1.5 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors"
        >
          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </>
    );
  }

  if (eventItem.kind === 'bill') {
    return (
      <>
        {onToggleBillPaid && (
          <button
            type="button"
            onClick={() => onToggleBillPaid(eventItem.raw)}
            title="Alternar status pago"
            aria-label={`Alternar pagamento de ${eventItem.title}`}
            className="p-1.5 rounded-md bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 transition-colors"
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
        {onEditBill && (
          <button
            type="button"
            onClick={() => onEditBill(eventItem.raw)}
            title="Editar conta"
            aria-label={`Editar conta ${eventItem.title}`}
            className="p-1.5 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors"
          >
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </>
    );
  }

  return (
    <>
      {onToggleIncomeReceived && (
        <button
          type="button"
          onClick={() => onToggleIncomeReceived(eventItem.raw)}
          title="Alternar status recebido"
          aria-label={`Alternar recebimento de ${eventItem.title}`}
          className="p-1.5 rounded-md bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 transition-colors"
        >
          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
      {onEditIncome && (
        <button
          type="button"
          onClick={() => onEditIncome(eventItem.raw)}
          title="Editar receita"
          aria-label={`Editar receita ${eventItem.title}`}
          className="p-1.5 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors"
        >
          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </>
  );
}

function resolveFilterPillClass(isSelected) {
  if (isSelected) return 'bg-white text-neutral-950 shadow-sm';
  return 'bg-neutral-950 text-neutral-400 hover:text-white border border-white/[0.06]';
}

function resolveCalendarCellClass(isSelected, hasEvents, isToday) {
  if (isSelected) {
    return 'bg-emerald-500/15 border-emerald-400/60 ring-1 ring-emerald-400/40';
  }
  if (hasEvents) {
    return 'bg-neutral-950/90 border-white/15 hover:border-emerald-400/40';
  }
  if (isToday) {
    return 'bg-neutral-950/60 border-indigo-400/40';
  }
  return 'bg-neutral-950/40 border-white/[0.04] hover:border-white/15';
}

function resolveDayNumberClass(isToday) {
  if (isToday) return 'text-indigo-300 font-bold';
  return 'text-neutral-400';
}

function resolveNetTextClass(netBrl) {
  if (netBrl > 0) return 'text-emerald-400';
  if (netBrl < 0) return 'text-rose-400';
  return 'text-neutral-300';
}

function formatSignedMoney(amount) {
  if (amount > 0) return `+${formatCurrency(amount)}`;
  if (amount < 0) return `-${formatCurrency(Math.abs(amount))}`;
  return formatCurrency(0);
}

function resolveEventKindLabel(kind) {
  if (kind === 'income') return 'Receita';
  if (kind === 'bill') return 'Conta';
  return 'Assinatura';
}

function resolveEventKindBadgeClass(kind) {
  if (kind === 'income') {
    return 'bg-sky-500/15 text-sky-300 border-sky-500/30';
  }
  if (kind === 'bill') {
    return 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30';
  }
  return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
}

function resolveEventAmountClass(kind) {
  if (kind === 'income') return 'text-sky-300';
  return 'text-white';
}

function formatEventAmount(kind, amountBrl) {
  if (kind === 'income') return `+${formatCurrency(amountBrl)}`;
  return `-${formatCurrency(amountBrl)}`;
}

function formatCompactCalendarAmount(amountBrl) {
  const absolute = Math.abs(Number(amountBrl) || 0);
  if (absolute >= 1000) {
    return `${(absolute / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return Math.round(absolute).toString();
}
