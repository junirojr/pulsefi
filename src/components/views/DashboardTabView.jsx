import { Suspense, lazy } from 'react';

const ConsolidatedKpisCard = lazy(() =>
  import('../ConsolidatedKpisCard')
);
const CategoryBudgetsCard = lazy(() =>
  import('../CategoryBudgetsCard').then((mod) => ({
    default: mod.CategoryBudgetsCard,
  }))
);
const EmergencyFundCard = lazy(() =>
  import('../EmergencyFundCard').then((mod) => ({
    default: mod.EmergencyFundCard,
  }))
);
const BankAccountsCard = lazy(() =>
  import('../BankAccountsCard').then((mod) => ({
    default: mod.BankAccountsCard,
  }))
);
const MonthlyComparisonCard = lazy(() =>
  import('../MonthlyComparisonCard').then((mod) => ({
    default: mod.MonthlyComparisonCard,
  }))
);
const CashflowProjectionCard = lazy(() =>
  import('../CashflowProjectionCard')
);
const InsightsPanelCard = lazy(() => import('../InsightsPanelCard'));

export function DashboardTabView({
  consolidatedKpis,
  ledger6MonthEvolution,
  categoryBudgetsState,
  selectedMonth,
  bankAccounts,
  bankAccountsSummary,
  investments,
  transactions,
  payableBills,
  monthlySubscriptionsBrl,
  monthComparison,
  cashflowProjection,
  consolidated12MonthCashflow,
  monthlyBudget,
  subscriptionsCount,
  topVillain,
  paymentBreakdown,
  personalInflation,
  pausedSavings,
  monthlyHistory,
  onSaveBankAccount,
  onDeleteBankAccount,
  onShowToast,
}) {
  return (
    <div className="space-y-4">
      <Suspense
        fallback={
          <div className="h-56 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
        }
      >
        <ConsolidatedKpisCard
          kpis={consolidatedKpis}
          ledger6MonthEvolution={ledger6MonthEvolution}
        />
      </Suspense>

      <Suspense
        fallback={
          <div className="h-44 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
        }
      >
        <CategoryBudgetsCard
          usage={categoryBudgetsState.usage}
          selectedMonth={selectedMonth}
          onSaveBudget={(category, limit) => {
            categoryBudgetsState.saveCategoryBudget(category, limit);
            onShowToast(`Teto de ${category} salvo!`);
          }}
          onDeleteBudget={(budgetId) => {
            categoryBudgetsState.deleteCategoryBudget(budgetId);
            onShowToast('Teto removido.');
          }}
        />
      </Suspense>

      <Suspense fallback={null}>
        <EmergencyFundCard
          bankAccounts={bankAccounts}
          investments={investments}
          transactions={transactions}
          payableBills={payableBills}
          monthlySubscriptionsBrl={monthlySubscriptionsBrl}
          selectedMonth={selectedMonth}
        />
      </Suspense>

      <Suspense fallback={null}>
        <BankAccountsCard
          accounts={bankAccounts}
          summary={bankAccountsSummary}
          onSaveAccount={(draft, id) => {
            onSaveBankAccount(draft, id);
            onShowToast('Saldo da conta atualizado!');
          }}
          onDeleteAccount={(id) => {
            onDeleteBankAccount(id);
            onShowToast('Conta removida.');
          }}
        />
      </Suspense>

      <Suspense fallback={null}>
        <MonthlyComparisonCard comparison={monthComparison} />
      </Suspense>

      <Suspense
        fallback={
          <div className="h-56 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
        }
      >
        <CashflowProjectionCard
          projection={cashflowProjection}
          consolidatedMonths={consolidated12MonthCashflow}
          monthlyBudget={monthlyBudget}
        />
      </Suspense>

      {subscriptionsCount > 0 && (
        <Suspense
          fallback={
            <div className="h-44 bg-neutral-900/50 border border-white/[0.06] rounded-xl animate-pulse" />
          }
        >
          <InsightsPanelCard
            topVillain={topVillain}
            paymentBreakdown={paymentBreakdown}
            personalInflation={personalInflation}
            pausedSavings={pausedSavings}
            monthlyHistory={monthlyHistory}
          />
        </Suspense>
      )}
    </div>
  );
}
