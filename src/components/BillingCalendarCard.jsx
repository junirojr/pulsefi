import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  CheckCircle2,
  Edit3,
} from 'lucide-react';
import { buildBillingCalendarMonth } from '../domain/insights';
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

/**
 * Interactive monthly billing calendar showing which days carry subscription charges,
 * helping users align renewals with credit card statement closing dates.
 */
export function BillingCalendarCard({
  subscriptions,
  usdRate,
  onMarkAsPaid,
  onEdit,
}) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDayNumber, setSelectedDayNumber] = useState(null);

  const calendar = useMemo(
    () => buildBillingCalendarMonth(subscriptions, viewYear, viewMonth, usdRate),
    [subscriptions, viewYear, viewMonth, usdRate]
  );

  const monthTotalBrl = useMemo(
    () => calendar.days.reduce((sum, dayEntry) => sum + dayEntry.totalBrl, 0),
    [calendar.days]
  );

  const selectedDayEntry = useMemo(() => {
    if (!selectedDayNumber) return null;
    return calendar.days.find((entry) => entry.day === selectedDayNumber) || null;
  }, [calendar.days, selectedDayNumber]);

  const handlePreviousMonth = () => {
    setSelectedDayNumber(null);
    if (viewMonth === 0) {
      setViewYear((previous) => previous - 1);
      setViewMonth(11);
      return;
    }
    setViewMonth((previous) => previous - 1);
  };

  const handleNextMonth = () => {
    setSelectedDayNumber(null);
    if (viewMonth === 11) {
      setViewYear((previous) => previous + 1);
      setViewMonth(0);
      return;
    }
    setViewMonth((previous) => previous + 1);
  };

  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(today.getDate()).padStart(2, '0')}`;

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
              Calendário de Cobranças — {MONTH_NAMES[viewMonth]} {viewYear}
            </h3>
            <p className="text-[11px] text-neutral-500">
              Total previsto no mês:{' '}
              <span className="font-mono text-neutral-300">
                {formatCurrency(monthTotalBrl)}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePreviousMonth}
            aria-label="Mês anterior"
            className="min-h-[34px] min-w-[34px] rounded-lg bg-neutral-950 border border-white/[0.08] hover:border-white/20 text-neutral-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Próximo mês"
            className="min-h-[34px] min-w-[34px] rounded-lg bg-neutral-950 border border-white/[0.08] hover:border-white/20 text-neutral-300 hover:text-white flex items-center justify-center transition-colors"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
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
          <div key={`empty_${emptyIndex}`} className="h-14 sm:h-16 rounded-lg" />
        ))}

        {calendar.days.map((dayEntry) => {
          const hasBills = dayEntry.bills.length > 0;
          const isToday = dayEntry.isoDate === todayIso;
          const isSelected = selectedDayNumber === dayEntry.day;
          const hasTrial = dayEntry.bills.some((bill) => bill.status === 'trial');
          const cellClass = resolveCalendarCellClass(isSelected, hasBills, isToday);

          return (
            <button
              key={dayEntry.isoDate}
              type="button"
              onClick={() => setSelectedDayNumber(dayEntry.day)}
              aria-pressed={isSelected}
              aria-label={`Dia ${dayEntry.day}, ${dayEntry.bills.length} cobrança(s)`}
              className={`h-14 sm:h-16 p-1.5 rounded-lg border text-left flex flex-col justify-between transition-all ${cellClass}`}
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className={`text-[11px] font-mono ${resolveDayNumberClass(isToday)}`}
                >
                  {dayEntry.day}
                </span>
                {hasBills && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${resolveBillDotClass(hasTrial)}`}
                  />
                )}
              </div>

              {hasBills && (
                <div className="w-full overflow-hidden">
                  <p className="text-[10px] font-mono font-semibold text-emerald-300 truncate">
                    {formatCurrency(dayEntry.totalBrl)}
                  </p>
                  <p className="text-[9px] text-neutral-400 truncate hidden sm:block">
                    {dayEntry.bills[0].name}
                  </p>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected Day Drawer */}
      {selectedDayEntry && (
        <div className="p-3.5 rounded-xl bg-neutral-950 border border-white/[0.08] space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-white">
              Dia {selectedDayEntry.day} de {MONTH_NAMES[viewMonth]}
            </p>
            <span className="text-xs font-mono text-emerald-400">
              {formatCurrency(selectedDayEntry.totalBrl)}
            </span>
          </div>

          {selectedDayEntry.bills.length === 0 && (
            <p className="text-xs text-neutral-500">
              Nenhuma cobrança prevista para este dia.
            </p>
          )}

          {selectedDayEntry.bills.length > 0 && (
            <ul className="space-y-2" role="list">
              {selectedDayEntry.bills.map((bill) => (
                <li
                  key={bill.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-neutral-900 border border-white/[0.06]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">
                      {bill.name}
                    </p>
                    <p className="text-[10px] text-neutral-500 truncate">
                      {bill.cardMeta} • {bill.category}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono font-semibold text-white">
                      {formatCurrency(bill.brlCharge)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onMarkAsPaid(bill)}
                      title="Marcar como paga"
                      aria-label={`Marcar ${bill.name} como paga`}
                      className="p-1.5 rounded-md bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEdit(bill)}
                      title="Editar"
                      aria-label={`Editar ${bill.name}`}
                      className="p-1.5 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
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

function resolveCalendarCellClass(isSelected, hasBills, isToday) {
  if (isSelected) {
    return 'bg-emerald-500/15 border-emerald-400/60 ring-1 ring-emerald-400/40';
  }
  if (hasBills) {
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

function resolveBillDotClass(hasTrial) {
  if (hasTrial) return 'bg-amber-400';
  return 'bg-emerald-400';
}
