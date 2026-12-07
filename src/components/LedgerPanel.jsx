import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  X,
  Edit3,
  Trash2,
  ArrowUpCircle,
  ArrowDownCircle,
  Link2,
  BarChart2,
  Upload,
  ChevronLeft,
  ChevronRight,
  Tag,
  FileText,
  Repeat,
  Sparkles,
} from 'lucide-react';
import {
  calculateMonthlyLedgerMetrics,
  calculatePlannedVsActualByCategory,
  filterTransactionsByMonth,
} from '../domain/ledger';
import { parseMonthKey } from '../domain/monthlyCashflow';
import { formatCurrency, formatShortDate } from '../domain/formatters';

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

const TYPE_FILTERS = [
  { id: 'all', label: 'Tudo' },
  { id: 'expense', label: 'Saídas' },
  { id: 'income', label: 'Entradas' },
];

/**
 * Wave 2 Retrospective Ledger view:
 * - Realized monthly inflows, outflows, and net balance
 * - Planned vs. Actual category comparison
 * - Searchable transaction list with linked-settlement badges (anti-double-counting)
 */
export function LedgerPanel({
  selectedMonth,
  transactions,
  subscriptions,
  payableBills,
  usdRate,
  categorizationRulesCount = 0,
  recurringSuggestions = [],
  detectedSubscriptions = [],
  renameSuggestions = [],
  onStepMonth,
  onSelectMonth,
  onOpenRulesModal,
  onOpenReportModal,
  onAcceptRecurringSuggestion,
  onDismissRecurringSuggestion,
  onAcceptDetectedSubscription,
  onDismissDetectedSubscription,
  onStandardizeNames,
  onAddTransaction,
  onOpenImportModal,
  onEditTransaction,
  onDeleteTransaction,
}) {
  const [typeFilter, setTypeFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showPlannedVsActual, setShowPlannedVsActual] = useState(true);

  const [year, monthNumber] = parseMonthKey(selectedMonth);
  const monthLabel = `${MONTH_NAMES[monthNumber - 1]} ${year}`;

  const metrics = useMemo(
    () => calculateMonthlyLedgerMetrics(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const filteredTransactions = useMemo(
    () =>
      filterTransactionsByMonth(transactions, selectedMonth, {
        type: typeFilter,
        accountName: accountFilter,
        query: searchQuery,
      }),
    [transactions, selectedMonth, typeFilter, accountFilter, searchQuery]
  );

  const plannedVsActual = useMemo(
    () =>
      calculatePlannedVsActualByCategory({
        subscriptions,
        payableBills,
        transactions,
        targetMonth: selectedMonth,
        usdRate,
      }),
    [subscriptions, payableBills, transactions, selectedMonth, usdRate]
  );

  const accountNames = useMemo(
    () => metrics.byAccount.map((entry) => entry.label),
    [metrics.byAccount]
  );

  const latestOtherMonth = useMemo(() => {
    if (metrics.count > 0 || !Array.isArray(transactions) || transactions.length === 0) {
      return null;
    }
    let latest = null;
    for (const tx of transactions) {
      const monthKey = String(tx?.occurredDate || '').slice(0, 7);
      if (!monthKey || monthKey === selectedMonth) continue;
      if (!latest || monthKey > latest) {
        latest = monthKey;
      }
    }
    return latest;
  }, [metrics.count, transactions, selectedMonth]);

  const latestOtherMonthLabel = useMemo(() => {
    if (!latestOtherMonth) return '';
    const [otherYear, otherMonthNumber] = parseMonthKey(latestOtherMonth);
    return `${MONTH_NAMES[otherMonthNumber - 1]} ${otherYear}`;
  }, [latestOtherMonth]);

  return (
    <div className="space-y-4">
      {/* Realized Summary + Primary CTA */}
      <section
        aria-labelledby="ledger-summary-heading"
        className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 subtle-ring space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h3
                id="ledger-summary-heading"
                className="text-xs font-semibold text-white"
              >
                Extrato Realizado — {monthLabel}
              </h3>
              <p className="text-[11px] text-neutral-400 mt-0.5">
                Movimentações reais registradas + contas/receitas já quitadas no mês
              </p>
            </div>
            {typeof onStepMonth === 'function' && (
              <div className="flex items-center gap-1 bg-neutral-950 p-1 rounded-lg border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => onStepMonth(-1)}
                  aria-label="Mês anterior no extrato"
                  className="min-h-[30px] min-w-[30px] rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="px-2 text-xs font-semibold text-white min-w-[112px] text-center">
                  {monthLabel}
                </span>
                <button
                  type="button"
                  onClick={() => onStepMonth(1)}
                  aria-label="Próximo mês no extrato"
                  className="min-h-[30px] min-w-[30px] rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {typeof onOpenReportModal === 'function' && (
              <button
                type="button"
                onClick={onOpenReportModal}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-neutral-200 hover:text-white font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                Relatório
              </button>
            )}
            {typeof onOpenRulesModal === 'function' && (
              <button
                type="button"
                onClick={onOpenRulesModal}
                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-neutral-200 hover:text-white font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                Regras
                {categorizationRulesCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-mono">
                    {categorizationRulesCount}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenImportModal}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-neutral-200 hover:text-white font-medium text-xs inline-flex items-center gap-1.5 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Importar Planilha
            </button>
            <button
              type="button"
              onClick={onAddTransaction}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-neutral-200 active:scale-[0.98] text-neutral-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-all shadow-sm"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
              Nova Transação
            </button>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
            <dt className="text-[11px] text-neutral-400 flex items-center gap-1.5">
              <ArrowUpCircle className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              Entradas Realizadas
            </dt>
            <dd className="text-base font-semibold font-mono text-emerald-400 tabular-nums mt-1">
              +{formatCurrency(metrics.totalIncome)}
            </dd>
          </div>

          <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
            <dt className="text-[11px] text-neutral-400 flex items-center gap-1.5">
              <ArrowDownCircle className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
              Saídas Realizadas
            </dt>
            <dd className="text-base font-semibold font-mono text-white tabular-nums mt-1">
              -{formatCurrency(metrics.totalExpense)}
            </dd>
          </div>

          <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
            <dt className="text-[11px] text-neutral-400">Saldo Realizado</dt>
            <dd
              className={`text-base font-semibold font-mono tabular-nums mt-1 ${resolveBalanceTextClass(
                metrics.netBalance
              )}`}
            >
              {formatSignedCurrency(metrics.netBalance)}
            </dd>
          </div>
        </dl>

        {(detectedSubscriptions.length > 0 || renameSuggestions.length > 0) && (
          <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles
                  className="w-4 h-4 text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <p className="text-xs font-semibold text-emerald-200">
                  Análise Inteligente do Extrato
                </p>
              </div>
              {renameSuggestions.length > 0 &&
                typeof onStandardizeNames === 'function' && (
                  <button
                    type="button"
                    onClick={() => onStandardizeNames(renameSuggestions)}
                    className="min-h-[32px] px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-[11px] transition-colors shrink-0"
                  >
                    Padronizar e categorizar ({renameSuggestions.length})
                  </button>
                )}
            </div>

            {renameSuggestions.length > 0 && (
              <p className="text-[11px] text-neutral-300">
                Ex.: &quot;{renameSuggestions[0].originalDescription}&quot; →{' '}
                <span className="text-emerald-300 font-medium">
                  {renameSuggestions[0].cleanDescription}
                </span>
              </p>
            )}

            {detectedSubscriptions.length > 0 &&
              typeof onAcceptDetectedSubscription === 'function' && (
                <div className="space-y-2">
                  <p className="text-[11px] font-medium text-neutral-300">
                    Assinaturas reconhecidas no Extrato ({detectedSubscriptions.length})
                  </p>
                  <ul className="space-y-2" role="list">
                    {detectedSubscriptions.slice(0, 4).map((sub) => (
                      <li
                        key={sub.id}
                        className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 p-2.5 rounded-lg bg-neutral-950/70 border border-white/[0.06]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-white truncate">
                            {sub.name}
                          </p>
                          <p className="text-[11px] text-neutral-400">
                            {formatCurrency(sub.amount)}/mês · {sub.category}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {typeof onDismissDetectedSubscription === 'function' && (
                            <button
                              type="button"
                              onClick={() => onDismissDetectedSubscription(sub)}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/10 text-neutral-300 hover:text-white font-medium text-[11px] transition-colors"
                            >
                              Recusar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onAcceptDetectedSubscription(sub)}
                            className="min-h-[32px] px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-[11px] transition-colors"
                          >
                            Adicionar Assinatura
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
          </div>
        )}

        {recurringSuggestions.length > 0 &&
          typeof onAcceptRecurringSuggestion === 'function' && (
            <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-500/25 space-y-2.5">
              <div className="flex items-center gap-2">
                <Repeat className="w-4 h-4 text-indigo-400 shrink-0" aria-hidden="true" />
                <p className="text-xs font-semibold text-indigo-200">
                  Recorrências detectadas no Extrato ({recurringSuggestions.length})
                </p>
              </div>
              <ul className="space-y-2" role="list">
                {recurringSuggestions.slice(0, 4).map((suggestion) => (
                  <li
                    key={suggestion.id}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 p-2.5 rounded-lg bg-neutral-950/70 border border-white/[0.06]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-white truncate">
                        {suggestion.description}
                      </p>
                      <p className="text-[11px] text-neutral-400">
                        {suggestion.distinctMonthsCount} meses · média{' '}
                        {formatCurrency(suggestion.suggestedAmount)} ·{' '}
                        {suggestion.suggestedCategory}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {typeof onDismissRecurringSuggestion === 'function' && (
                        <button
                          type="button"
                          onClick={() => onDismissRecurringSuggestion(suggestion)}
                          className="min-h-[32px] px-2.5 py-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/10 text-neutral-300 hover:text-white font-medium text-[11px] transition-colors"
                        >
                          Recusar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onAcceptRecurringSuggestion(suggestion)}
                        className="min-h-[32px] px-3 py-1 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-neutral-950 font-semibold text-[11px] transition-colors"
                      >
                        {resolveRecurringActionLabel(suggestion.type)}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
      </section>

      {/* Planned vs Actual Comparison */}
      {plannedVsActual.length > 0 && (
        <section
          aria-labelledby="planned-vs-actual-heading"
          className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 subtle-ring space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-indigo-400" aria-hidden="true" />
              <h3
                id="planned-vs-actual-heading"
                className="text-xs font-semibold text-white"
              >
                Previsto vs. Realizado por Categoria
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowPlannedVsActual((previous) => !previous)}
              className="text-[11px] text-neutral-400 hover:text-white transition-colors"
            >
              {resolveComparisonToggleLabel(showPlannedVsActual)}
            </button>
          </div>

          {showPlannedVsActual && (
            <ul className="space-y-2.5 pt-1" role="list">
              {plannedVsActual.slice(0, 6).map((row) => {
                const barWidth = Math.min(100, row.percentUsed);
                const barClass = resolveComparisonBarClass(row.planned, row.actual);

                return (
                  <li key={row.category} className="space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-medium text-neutral-200">
                        {row.category}
                      </span>
                      <span className="font-mono text-neutral-400 tabular-nums">
                        Realizado:{' '}
                        <strong className="text-white">
                          {formatCurrency(row.actual)}
                        </strong>{' '}
                        / Previsto: {formatCurrency(row.planned)}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barClass}`}
                        style={{ width: `${barWidth}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Search & Filters + Transactions List */}
      <section
        aria-label="Lista de transações do mês"
        className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 subtle-ring space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between">
          <div className="relative flex-1">
            <label htmlFor="ledger-search-input" className="sr-only">
              Buscar transações por descrição, categoria ou conta
            </label>
            <Search
              className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="ledger-search-input"
              type="search"
              value={searchQuery}
              onChange={(changeEvent) => setSearchQuery(changeEvent.target.value)}
              placeholder="Buscar no extrato (descrição, conta, categoria...)"
              className="w-full min-h-[38px] bg-neutral-950 border border-white/[0.08] rounded-lg py-1.5 pl-8 pr-8 text-xs text-neutral-200 placeholder-neutral-500 focus:outline-none focus:border-neutral-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Limpar busca do extrato"
                className="min-h-[30px] min-w-[30px] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div
              role="group"
              aria-label="Filtrar por tipo de transação"
              className="inline-flex items-center gap-1 bg-neutral-950 p-1 rounded-lg border border-white/[0.06]"
            >
              {TYPE_FILTERS.map((filterOption) => {
                const isSelected = typeFilter === filterOption.id;
                const pillClass = resolvePillClass(isSelected);
                return (
                  <button
                    key={filterOption.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setTypeFilter(filterOption.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors ${pillClass}`}
                  >
                    {filterOption.label}
                  </button>
                );
              })}
            </div>

            {accountNames.length > 0 && (
              <div>
                <label htmlFor="ledger-account-filter" className="sr-only">
                  Filtrar por conta ou cartão
                </label>
                <select
                  id="ledger-account-filter"
                  value={accountFilter}
                  onChange={(changeEvent) =>
                    setAccountFilter(changeEvent.target.value)
                  }
                  className="min-h-[34px] bg-neutral-950 border border-white/[0.08] rounded-lg px-2.5 py-1 text-[11px] text-neutral-200 focus:outline-none focus:border-white/30"
                >
                  <option value="ALL">Todas as contas</option>
                  {accountNames.map((account) => (
                    <option key={account} value={account}>
                      {account}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {filteredTransactions.length === 0 && (
          <div className="py-8 text-center space-y-2.5">
            <p className="text-xs font-medium text-neutral-300">
              {resolveEmptyLedgerTitle(metrics.count)}
            </p>
            <p className="text-[11px] text-neutral-500 max-w-sm mx-auto">
              {resolveEmptyLedgerDescription(metrics.count)}
            </p>
            {latestOtherMonth && typeof onSelectMonth === 'function' && (
              <button
                type="button"
                onClick={() => onSelectMonth(latestOtherMonth)}
                className="mt-1 min-h-[34px] px-3 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-emerald-400 hover:text-emerald-300 text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
              >
                Ir para {latestOtherMonthLabel}
              </button>
            )}
          </div>
        )}

        {filteredTransactions.length > 0 && (
          <ul className="space-y-2" role="list">
            {filteredTransactions.map((tx) => {
              const isIncome = tx.type === 'income';
              const isLinked = Boolean(
                tx.payableBillId ||
                  tx.expectedIncomeId ||
                  tx.debtInstallmentId ||
                  tx.debtEntryId
              );

              return (
                <li
                  key={tx.id}
                  className="p-3 rounded-lg bg-neutral-950/80 border border-white/[0.06] hover:border-white/[0.12] flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <TransactionTypeIcon isIncome={isIncome} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs font-semibold text-white truncate">
                          {tx.description}
                        </p>
                        {isLinked && (
                          <span
                            title="Liquidada pelo Fluxo do Mês (sem contagem dupla na Sobra Prevista)"
                            className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-300 border border-indigo-500/25"
                          >
                            <Link2 className="w-2.5 h-2.5" aria-hidden="true" />
                            Vinculada
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-neutral-500 truncate mt-0.5">
                        {formatShortDate(tx.occurredDate)} • {tx.category} •{' '}
                        {tx.accountName}
                        {formatOptionalFundingSuffix(tx.fundingSource)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-xs font-mono font-semibold tabular-nums ${resolveTransactionAmountClass(
                        isIncome
                      )}`}
                    >
                      {formatTransactionAmount(isIncome, tx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      aria-label={`Editar transação ${tx.description}`}
                      className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx)}
                      aria-label={`Excluir transação ${tx.description}`}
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
  );
}

export default LedgerPanel;

function TransactionTypeIcon({ isIncome }) {
  if (isIncome) {
    return (
      <ArrowUpCircle className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
    );
  }
  return (
    <ArrowDownCircle className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />
  );
}

function resolveBalanceTextClass(balance) {
  if (balance > 0) return 'text-emerald-400';
  if (balance < 0) return 'text-rose-400';
  return 'text-neutral-200';
}

function formatSignedCurrency(amount) {
  if (amount > 0) return `+${formatCurrency(amount)}`;
  if (amount < 0) return `-${formatCurrency(Math.abs(amount))}`;
  return formatCurrency(0);
}

function resolveComparisonToggleLabel(isVisible) {
  if (isVisible) return 'Ocultar';
  return 'Mostrar';
}

function resolveComparisonBarClass(planned, actual) {
  if (planned > 0 && actual > planned) return 'bg-rose-400';
  if (planned > 0 && actual >= planned * 0.85) return 'bg-amber-400';
  return 'bg-indigo-400';
}

function resolvePillClass(isSelected) {
  if (isSelected) return 'bg-white text-neutral-950 shadow-sm';
  return 'text-neutral-400 hover:text-white';
}

function resolveEmptyLedgerTitle(monthTotalCount) {
  if (monthTotalCount === 0) return 'Nenhuma transação registrada neste mês';
  return 'Nenhuma transação encontrada para os filtros';
}

function resolveEmptyLedgerDescription(monthTotalCount) {
  if (monthTotalCount === 0) {
    return 'Lance despesas/receitas do dia a dia ou marque contas/rendas como pagas no Fluxo do Mês para preencher o extrato automaticamente.';
  }
  return 'Ajuste a busca, tipo ou conta selecionada para ver mais lançamentos.';
}

function formatOptionalFundingSuffix(fundingSource) {
  if (!fundingSource) return '';
  return ` • ${fundingSource}`;
}

function resolveTransactionAmountClass(isIncome) {
  if (isIncome) return 'text-emerald-400';
  return 'text-white';
}

function formatTransactionAmount(isIncome, amount) {
  if (isIncome) return `+${formatCurrency(amount)}`;
  return `-${formatCurrency(amount)}`;
}

function resolveRecurringActionLabel(type) {
  if (type === 'income') return 'Criar receita recorrente';
  return 'Criar conta fixa';
}
