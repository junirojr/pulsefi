import { useCallback, useState } from 'react';

const CLOSED_CASHFLOW_MODAL = {
  isOpen: false,
  mode: 'income',
  editingItem: null,
};

const CLOSED_TRANSACTION_MODAL = {
  isOpen: false,
  editingTransaction: null,
};

const CLOSED_INVESTMENT_MODAL = {
  isOpen: false,
  editingInvestment: null,
};

const CLOSED_INVESTMENT_MOVEMENT_MODAL = {
  isOpen: false,
  investment: null,
};

const CLOSED_GOAL_MODAL = {
  isOpen: false,
  editingGoal: null,
};

const CLOSED_DEBT_MODAL = {
  isOpen: false,
  defaultCounterpartyId: '',
};

const CLOSED_COUNTERPARTY_MODAL = {
  isOpen: false,
  editingCounterparty: null,
};

const CLOSED_DEBT_ENTRY_MODAL = {
  isOpen: false,
  debt: null,
  initialEntryType: 'payment',
};

const CLOSED_CREDIT_CARD_MODAL = {
  isOpen: false,
  editingCard: null,
};

export function useAppModals() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState(null);
  const [presetService, setPresetService] = useState(null);
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [isStatementImportOpen, setIsStatementImportOpen] = useState(false);
  const [isRulesModalOpen, setIsRulesModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);

  const [cashflowModalState, setCashflowModalState] = useState(
    CLOSED_CASHFLOW_MODAL
  );
  const [transactionModalState, setTransactionModalState] = useState(
    CLOSED_TRANSACTION_MODAL
  );
  const [investmentModalState, setInvestmentModalState] = useState(
    CLOSED_INVESTMENT_MODAL
  );
  const [investmentMovementModalState, setInvestmentMovementModalState] =
    useState(CLOSED_INVESTMENT_MOVEMENT_MODAL);
  const [goalModalState, setGoalModalState] = useState(CLOSED_GOAL_MODAL);
  const [debtModalState, setDebtModalState] = useState(CLOSED_DEBT_MODAL);
  const [counterpartyModalState, setCounterpartyModalState] = useState(
    CLOSED_COUNTERPARTY_MODAL
  );
  const [debtEntryModalState, setDebtEntryModalState] = useState(
    CLOSED_DEBT_ENTRY_MODAL
  );
  const [cloudModalState, setCloudModalState] = useState({
    isOpen: false,
    tab: 'cloud',
    authMode: 'login',
  });
  const [creditCardModalState, setCreditCardModalState] = useState(
    CLOSED_CREDIT_CARD_MODAL
  );

  const closeSubscriptionModal = useCallback(() => {
    setIsModalOpen(false);
    setPresetService(null);
  }, []);

  const closeCloudModal = useCallback(() => {
    setCloudModalState((previous) => ({ ...previous, isOpen: false }));
  }, []);

  const closeCashflowModal = useCallback(() => {
    setCashflowModalState(CLOSED_CASHFLOW_MODAL);
  }, []);

  const closeTransactionModal = useCallback(() => {
    setTransactionModalState(CLOSED_TRANSACTION_MODAL);
  }, []);

  const closeInvestmentModal = useCallback(() => {
    setInvestmentModalState(CLOSED_INVESTMENT_MODAL);
  }, []);

  const closeInvestmentMovementModal = useCallback(() => {
    setInvestmentMovementModalState(CLOSED_INVESTMENT_MOVEMENT_MODAL);
  }, []);

  const closeGoalModal = useCallback(() => {
    setGoalModalState(CLOSED_GOAL_MODAL);
  }, []);

  const closeDebtModal = useCallback(() => {
    setDebtModalState(CLOSED_DEBT_MODAL);
  }, []);

  const closeCounterpartyModal = useCallback(() => {
    setCounterpartyModalState(CLOSED_COUNTERPARTY_MODAL);
  }, []);

  const closeDebtEntryModal = useCallback(() => {
    setDebtEntryModalState(CLOSED_DEBT_ENTRY_MODAL);
  }, []);

  const closeCreditCardModal = useCallback(() => {
    setCreditCardModalState(CLOSED_CREDIT_CARD_MODAL);
  }, []);

  const resetAllModals = useCallback(() => {
    setIsAuditModalOpen(false);
    setCashflowModalState(CLOSED_CASHFLOW_MODAL);
    setTransactionModalState(CLOSED_TRANSACTION_MODAL);
    setIsStatementImportOpen(false);
    setIsRulesModalOpen(false);
    setIsReportModalOpen(false);
    setIsAiModalOpen(false);
    setInvestmentModalState(CLOSED_INVESTMENT_MODAL);
    setInvestmentMovementModalState(CLOSED_INVESTMENT_MOVEMENT_MODAL);
    setGoalModalState(CLOSED_GOAL_MODAL);
    setDebtModalState(CLOSED_DEBT_MODAL);
    setCounterpartyModalState(CLOSED_COUNTERPARTY_MODAL);
    setDebtEntryModalState(CLOSED_DEBT_ENTRY_MODAL);
    setCreditCardModalState(CLOSED_CREDIT_CARD_MODAL);
    setIsModalOpen(false);
    setEditingSub(null);
    setPresetService(null);
  }, []);

  return {
    isModalOpen,
    setIsModalOpen,
    editingSub,
    setEditingSub,
    presetService,
    setPresetService,
    closeSubscriptionModal,
    isPrivacyOpen,
    setIsPrivacyOpen,
    isAuditModalOpen,
    setIsAuditModalOpen,
    isStatementImportOpen,
    setIsStatementImportOpen,
    isRulesModalOpen,
    setIsRulesModalOpen,
    isReportModalOpen,
    setIsReportModalOpen,
    isAiModalOpen,
    setIsAiModalOpen,
    cashflowModalState,
    setCashflowModalState,
    closeCashflowModal,
    transactionModalState,
    setTransactionModalState,
    closeTransactionModal,
    investmentModalState,
    setInvestmentModalState,
    closeInvestmentModal,
    investmentMovementModalState,
    setInvestmentMovementModalState,
    closeInvestmentMovementModal,
    goalModalState,
    setGoalModalState,
    closeGoalModal,
    debtModalState,
    setDebtModalState,
    closeDebtModal,
    counterpartyModalState,
    setCounterpartyModalState,
    closeCounterpartyModal,
    debtEntryModalState,
    setDebtEntryModalState,
    closeDebtEntryModal,
    cloudModalState,
    setCloudModalState,
    closeCloudModal,
    creditCardModalState,
    setCreditCardModalState,
    closeCreditCardModal,
    resetAllModals,
  };
}
