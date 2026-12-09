import { Suspense, lazy } from 'react';
import {
  resolveInvestmentSavedToast,
  resolveRuleSavedToast,
} from '../../domain/appHelpers';
import { exportMonthlyReportToCsv } from '../../services/monthlyReportService';

const SubscriptionModal = lazy(() => import('../SubscriptionModal'));
const CloudAccountModal = lazy(() => import('../CloudAccountModal'));
const PrivacyPolicyModal = lazy(() => import('../PrivacyPolicyModal'));
const CashflowItemModal = lazy(() => import('../CashflowItemModal'));
const TransactionModal = lazy(() => import('../TransactionModal'));
const DebtModal = lazy(() => import('../DebtModal'));
const CounterpartyModal = lazy(() =>
  import('../DebtModal').then((mod) => ({
    default: mod.CounterpartyModal,
  }))
);
const DebtEntryModal = lazy(() =>
  import('../DebtModal').then((mod) => ({
    default: mod.DebtEntryModal,
  }))
);
const StatementImportModal = lazy(() => import('../StatementImportModal'));
const CategorizationRulesModal = lazy(() =>
  import('../CategorizationRulesModal')
);
const MonthlyReportModal = lazy(() => import('../MonthlyReportModal'));
const AiAssistantModal = lazy(() => import('../AiAssistantModal'));
const InvestmentModal = lazy(() => import('../InvestmentModal'));
const InvestmentMovementModal = lazy(() =>
  import('../InvestmentMovementModal')
);
const GoalModal = lazy(() => import('../GoalModal'));
const SubscriptionAuditModal = lazy(() => import('../SubscriptionAuditModal'));
const EmailConfirmedModal = lazy(() => import('../EmailConfirmedModal'));
const CreditCardModal = lazy(() =>
  import('../CreditCardModal').then((mod) => ({
    default: mod.CreditCardModal,
  }))
);

export function AppModalsHost({
  modals,
  activeWorkspace,
  usdRate,
  allCategories,
  workspaceSubscriptions,
  cashflow,
  ledger,
  debtsState,
  categorizationRules,
  investmentsState,
  creditCardsState,
  cloudAuth,
  alerts,
  aiAssistant,
  aiFinancialContext,
  monthlyReportSnapshot,
  emailRedirectStatus,
  onClearEmailRedirect,
  onAddCategory,
  onSaveSubscription,
  onUpdateSubscriptionStatus,
  onSaveIncome,
  onSaveBill,
  onSaveTransaction,
  onSaveDebt,
  onSaveCounterparty,
  onSaveDebtEntry,
  onImportSpreadsheetTransactions,
  onSaveGoal,
  onShowToast,
}) {
  return (
    <>
      {modals.isModalOpen && (
        <Suspense fallback={null}>
          <SubscriptionModal
            isOpen={modals.isModalOpen}
            editingSub={modals.editingSub}
            initialPreset={modals.presetService}
            defaultWorkspace={activeWorkspace}
            usdRate={usdRate}
            categories={allCategories}
            onAddCategory={onAddCategory}
            onClose={modals.closeSubscriptionModal}
            onSave={onSaveSubscription}
          />
        </Suspense>
      )}

      {modals.cloudModalState.isOpen && (
        <Suspense fallback={null}>
          <CloudAccountModal
            isOpen={modals.cloudModalState.isOpen}
            initialTab={modals.cloudModalState.tab}
            initialAuthMode={modals.cloudModalState.authMode || 'login'}
            onClose={modals.closeCloudModal}
            cloudAuth={cloudAuth}
            alerts={alerts}
            onShowToast={onShowToast}
            onOpenPrivacyPolicy={() => modals.setIsPrivacyOpen(true)}
          />
        </Suspense>
      )}

      {modals.isPrivacyOpen && (
        <Suspense fallback={null}>
          <PrivacyPolicyModal
            isOpen={modals.isPrivacyOpen}
            onClose={() => modals.setIsPrivacyOpen(false)}
          />
        </Suspense>
      )}

      {modals.cashflowModalState.isOpen && (
        <Suspense fallback={null}>
          <CashflowItemModal
            isOpen={modals.cashflowModalState.isOpen}
            mode={modals.cashflowModalState.mode}
            editingItem={modals.cashflowModalState.editingItem}
            selectedMonth={cashflow.selectedMonth}
            categories={allCategories}
            onClose={modals.closeCashflowModal}
            onSaveIncome={onSaveIncome}
            onSaveBill={onSaveBill}
          />
        </Suspense>
      )}

      {modals.transactionModalState.isOpen && (
        <Suspense fallback={null}>
          <TransactionModal
            isOpen={modals.transactionModalState.isOpen}
            editingTransaction={modals.transactionModalState.editingTransaction}
            selectedMonth={cashflow.selectedMonth}
            categories={allCategories}
            onClose={modals.closeTransactionModal}
            onSave={onSaveTransaction}
          />
        </Suspense>
      )}

      {modals.debtModalState.isOpen && (
        <Suspense fallback={null}>
          <DebtModal
            isOpen={modals.debtModalState.isOpen}
            counterparties={debtsState.counterparties}
            selectedMonth={cashflow.selectedMonth}
            defaultCounterpartyId={modals.debtModalState.defaultCounterpartyId}
            onClose={modals.closeDebtModal}
            onSaveDebt={onSaveDebt}
            onSaveCounterparty={(personDraft) =>
              debtsState.saveCounterparty(personDraft)
            }
          />
        </Suspense>
      )}

      {modals.counterpartyModalState.isOpen && (
        <Suspense fallback={null}>
          <CounterpartyModal
            isOpen={modals.counterpartyModalState.isOpen}
            editingCounterparty={modals.counterpartyModalState.editingCounterparty}
            onClose={modals.closeCounterpartyModal}
            onSave={onSaveCounterparty}
          />
        </Suspense>
      )}

      {modals.debtEntryModalState.isOpen && (
        <Suspense fallback={null}>
          <DebtEntryModal
            isOpen={modals.debtEntryModalState.isOpen}
            debt={modals.debtEntryModalState.debt}
            initialEntryType={modals.debtEntryModalState.initialEntryType}
            onClose={modals.closeDebtEntryModal}
            onSave={onSaveDebtEntry}
          />
        </Suspense>
      )}

      {modals.isStatementImportOpen && (
        <Suspense fallback={null}>
          <StatementImportModal
            isOpen={modals.isStatementImportOpen}
            existingTransactions={ledger.transactions}
            categorizationRules={categorizationRules.rules}
            onClose={() => modals.setIsStatementImportOpen(false)}
            onImportTransactions={onImportSpreadsheetTransactions}
          />
        </Suspense>
      )}

      {modals.isRulesModalOpen && (
        <Suspense fallback={null}>
          <CategorizationRulesModal
            isOpen={modals.isRulesModalOpen}
            rules={categorizationRules.rules}
            transactions={ledger.transactions}
            customCategories={allCategories}
            onSaveRule={(draft, existingId) => {
              categorizationRules.saveRule(draft, existingId);
              onShowToast(resolveRuleSavedToast(existingId));
            }}
            onToggleRuleActive={(ruleId) => {
              categorizationRules.toggleRuleActive(ruleId);
            }}
            onDeleteRule={(ruleId) => {
              categorizationRules.deleteRule(ruleId);
              onShowToast('Regra removida.', 'info');
            }}
            onApplyRulesToLedger={(updates) => {
              const updatedCount = ledger.recategorizeTransactionsBatch(updates);
              if (updatedCount > 0) {
                onShowToast(
                  `${updatedCount} lançamento(s) recategorizado(s) automaticamente!`
                );
              }
            }}
            onClose={() => modals.setIsRulesModalOpen(false)}
          />
        </Suspense>
      )}

      {modals.isReportModalOpen && (
        <Suspense fallback={null}>
          <MonthlyReportModal
            isOpen={modals.isReportModalOpen}
            snapshot={monthlyReportSnapshot}
            onExportCsv={(snapshot) => {
              exportMonthlyReportToCsv(snapshot);
              onShowToast('Relatório CSV exportado!');
            }}
            onClose={() => modals.setIsReportModalOpen(false)}
          />
        </Suspense>
      )}

      {modals.isAiModalOpen && (
        <Suspense fallback={null}>
          <AiAssistantModal
            isOpen={modals.isAiModalOpen}
            onClose={() => modals.setIsAiModalOpen(false)}
            aiState={aiAssistant}
            financialContext={aiFinancialContext}
            transactions={ledger.transactions}
            categorizationRules={categorizationRules.rules}
            categories={allCategories}
            onSaveTransaction={(draft) => ledger.saveTransaction(draft)}
            onRecategorizeBatch={(updates) =>
              ledger.recategorizeTransactionsBatch(updates)
            }
            onSaveCategorizationRule={(ruleDraft) =>
              categorizationRules.saveRule(ruleDraft)
            }
            onOpenCloudModal={() =>
              modals.setCloudModalState({
                isOpen: true,
                tab: 'cloud',
                authMode: 'signup',
              })
            }
            onShowToast={onShowToast}
          />
        </Suspense>
      )}

      {modals.investmentModalState.isOpen && (
        <Suspense fallback={null}>
          <InvestmentModal
            isOpen={modals.investmentModalState.isOpen}
            editingInvestment={modals.investmentModalState.editingInvestment}
            onSave={(draft, existingId) => {
              investmentsState.saveInvestment(draft, existingId);
              modals.closeInvestmentModal();
              onShowToast(resolveInvestmentSavedToast(existingId));
            }}
            onClose={modals.closeInvestmentModal}
          />
        </Suspense>
      )}

      {modals.investmentMovementModalState.isOpen && (
        <Suspense fallback={null}>
          <InvestmentMovementModal
            isOpen={modals.investmentMovementModalState.isOpen}
            investment={modals.investmentMovementModalState.investment}
            onSaveMovement={(draft) => {
              investmentsState.recordMovement(draft);
              modals.closeInvestmentMovementModal();
              onShowToast('Movimentação registrada!');
            }}
            onClose={modals.closeInvestmentMovementModal}
          />
        </Suspense>
      )}

      {modals.goalModalState.isOpen && (
        <Suspense fallback={null}>
          <GoalModal
            isOpen={modals.goalModalState.isOpen}
            editingGoal={modals.goalModalState.editingGoal}
            onClose={modals.closeGoalModal}
            onSave={onSaveGoal}
          />
        </Suspense>
      )}

      {modals.isAuditModalOpen && (
        <Suspense fallback={null}>
          <SubscriptionAuditModal
            isOpen={modals.isAuditModalOpen}
            subscriptions={workspaceSubscriptions}
            usdRate={usdRate}
            onUpdateStatus={onUpdateSubscriptionStatus}
            onClose={() => modals.setIsAuditModalOpen(false)}
          />
        </Suspense>
      )}

      {emailRedirectStatus.kind !== 'none' && (
        <Suspense fallback={null}>
          <EmailConfirmedModal
            redirectStatus={emailRedirectStatus}
            isAuthenticated={Boolean(cloudAuth.session)}
            onGoToLogin={() => {
              onClearEmailRedirect();
              modals.setCloudModalState({ isOpen: true, tab: 'cloud' });
            }}
            onClose={onClearEmailRedirect}
          />
        </Suspense>
      )}

      {modals.creditCardModalState.isOpen && (
        <Suspense fallback={null}>
          <CreditCardModal
            isOpen={modals.creditCardModalState.isOpen}
            editingCard={modals.creditCardModalState.editingCard}
            onClose={modals.closeCreditCardModal}
            onSave={(draft, existingId) => {
              creditCardsState.saveCard(draft, existingId);
              onShowToast('Cartão salvo com sucesso!');
            }}
          />
        </Suspense>
      )}
    </>
  );
}
