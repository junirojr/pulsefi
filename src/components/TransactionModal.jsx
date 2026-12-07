import React, { useState, useEffect, useRef } from 'react';
import { X, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';
import {
  CATEGORIES,
  DEFAULT_ACCOUNTS,
  FUNDING_SOURCES,
  LEDGER_CATEGORIES,
} from '../domain/constants';
import { getCurrentMonthKey } from '../domain/monthlyCashflow';
import { toIsoDate } from '../domain/subscriptions';

/**
 * Accessible dialog for logging or editing a realized income/expense transaction.
 */
export function TransactionModal({
  isOpen,
  editingTransaction,
  selectedMonth,
  categories = CATEGORIES,
  onClose,
  onSave,
}) {
  const [formData, setFormData] = useState(() =>
    buildInitialTransactionForm(editingTransaction, selectedMonth)
  );
  const descInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    setFormData(buildInitialTransactionForm(editingTransaction, selectedMonth));
    setTimeout(() => descInputRef.current?.focus(), 80);

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, editingTransaction, selectedMonth, onClose]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingTransaction);
  const modalTitle = resolveModalTitle(isEditing);

  const updateField = (fieldName, fieldValue) => {
    setFormData((previous) => ({ ...previous, [fieldName]: fieldValue }));
  };

  const handleSubmit = (formEvent) => {
    formEvent.preventDefault();
    const numericAmount = parseFloat(String(formData.amount).replace(',', '.'));
    const isValid =
      Boolean(formData.description.trim()) &&
      !isNaN(numericAmount) &&
      numericAmount > 0 &&
      Boolean(formData.occurredDate);

    if (!isValid) return;

    onSave(
      {
        type: formData.type,
        description: formData.description.trim(),
        amount: numericAmount,
        occurredDate: formData.occurredDate,
        category: formData.category,
        accountName: formData.accountName.trim() || 'Conta Principal',
        fundingSource: formData.fundingSource,
        notes: formData.notes.trim(),
        payableBillId: editingTransaction?.payableBillId || null,
        expectedIncomeId: editingTransaction?.expectedIncomeId || null,
        debtInstallmentId: editingTransaction?.debtInstallmentId || null,
        debtEntryId: editingTransaction?.debtEntryId || null,
      },
      editingTransaction?.id || null
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="transaction-modal-title"
        onClick={(mouseEvent) => mouseEvent.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-md rounded-t-2xl sm:rounded-xl shadow-2xl p-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h2
              id="transaction-modal-title"
              className="text-sm font-semibold text-white tracking-tight"
            >
              {modalTitle}
            </h2>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Registre uma entrada ou gasto realizado no extrato
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="min-h-[36px] min-w-[36px] rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 mt-4">
          {/* Type switcher */}
          <div
            role="group"
            aria-label="Tipo de transação"
            className="grid grid-cols-2 gap-1.5 bg-neutral-950 p-1 rounded-lg border border-white/[0.06]"
          >
            <button
              type="button"
              aria-pressed={formData.type === 'expense'}
              onClick={() => updateField('type', 'expense')}
              className={`min-h-[36px] rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${resolveTypeTabClass(
                formData.type === 'expense',
                'expense'
              )}`}
            >
              <ArrowDownCircle className="w-3.5 h-3.5" aria-hidden="true" />
              Despesa (Saída)
            </button>
            <button
              type="button"
              aria-pressed={formData.type === 'income'}
              onClick={() => updateField('type', 'income')}
              className={`min-h-[36px] rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${resolveTypeTabClass(
                formData.type === 'income',
                'income'
              )}`}
            >
              <ArrowUpCircle className="w-3.5 h-3.5" aria-hidden="true" />
              Receita (Entrada)
            </button>
          </div>

          <div>
            <label
              htmlFor="tx-form-description"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Descrição *
            </label>
            <input
              id="tx-form-description"
              ref={descInputRef}
              type="text"
              required
              maxLength={120}
              value={formData.description}
              onChange={(changeEvent) =>
                updateField('description', changeEvent.target.value)
              }
              placeholder="ex: Supermercado, Uber, Freelance..."
              className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="tx-form-amount"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Valor (R$) *
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-neutral-500 font-mono">
                  R$
                </span>
                <input
                  id="tx-form-amount"
                  type="number"
                  min="0.01"
                  max="100000000"
                  step="0.01"
                  required
                  value={formData.amount}
                  onChange={(changeEvent) =>
                    updateField('amount', changeEvent.target.value)
                  }
                  placeholder="120,00"
                  className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 pl-9 pr-2.5 text-xs text-white font-mono placeholder-neutral-600 focus:outline-none focus:border-white/40"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="tx-form-date"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Data *
              </label>
              <input
                id="tx-form-date"
                type="date"
                required
                value={formData.occurredDate}
                onChange={(changeEvent) =>
                  updateField('occurredDate', changeEvent.target.value)
                }
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="tx-form-category"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Categoria
              </label>
              <select
                id="tx-form-category"
                value={formData.category}
                onChange={(changeEvent) =>
                  updateField('category', changeEvent.target.value)
                }
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40"
              >
                {mergeCategoryOptions(categories, formData.category).map(
                  (categoryOption) => (
                    <option key={categoryOption.id} value={categoryOption.id}>
                      {categoryOption.label}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="tx-form-funding"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Origem / Pago com
              </label>
              <select
                id="tx-form-funding"
                value={formData.fundingSource}
                onChange={(changeEvent) =>
                  updateField('fundingSource', changeEvent.target.value)
                }
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40"
              >
                <option value="">Padrão (Conta)</option>
                {FUNDING_SOURCES.map((source) => (
                  <option key={source} value={source}>
                    {source}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-form-account"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Conta / Cartão
            </label>
            <input
              id="tx-form-account"
              type="text"
              maxLength={80}
              list="tx-default-accounts"
              value={formData.accountName}
              onChange={(changeEvent) =>
                updateField('accountName', changeEvent.target.value)
              }
              placeholder="ex: Nubank, Conta Principal, Pix..."
              className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
            />
            <datalist id="tx-default-accounts">
              {DEFAULT_ACCOUNTS.map((account) => (
                <option key={account} value={account} />
              ))}
            </datalist>
          </div>

          <div>
            <label
              htmlFor="tx-form-notes"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Observações (opcional)
            </label>
            <input
              id="tx-form-notes"
              type="text"
              maxLength={500}
              value={formData.notes}
              onChange={(changeEvent) =>
                updateField('notes', changeEvent.target.value)
              }
              placeholder="ex: Compra da semana, dividido..."
              className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
            />
          </div>

          <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-medium text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[40px] sm:min-h-0 px-4 py-2 sm:py-1.5 rounded-lg text-xs font-semibold text-neutral-950 bg-white hover:bg-neutral-200 active:scale-[0.98] transition-all"
            >
              Salvar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default TransactionModal;

function mergeCategoryOptions(categories, currentCategory) {
  const byId = new Map();
  for (const item of LEDGER_CATEGORIES) {
    byId.set(item.id, item);
  }
  for (const item of categories || []) {
    if (item?.id && !byId.has(item.id)) {
      byId.set(item.id, { id: item.id, label: item.label || item.id });
    }
  }
  const trimmed = String(currentCategory || '').trim();
  if (trimmed && !byId.has(trimmed)) {
    byId.set(trimmed, { id: trimmed, label: trimmed });
  }
  return Array.from(byId.values());
}

function buildInitialTransactionForm(editingTransaction, selectedMonth) {
  if (editingTransaction) {
    return {
      type: editingTransaction.type || 'expense',
      description: editingTransaction.description,
      amount: String(editingTransaction.amount),
      occurredDate: editingTransaction.occurredDate,
      category: editingTransaction.category || 'Outros',
      accountName: editingTransaction.accountName || 'Conta Principal',
      fundingSource: editingTransaction.fundingSource || '',
      notes: editingTransaction.notes || '',
    };
  }

  return {
    type: 'expense',
    description: '',
    amount: '',
    occurredDate: resolveDefaultDate(selectedMonth),
    category: 'Outros',
    accountName: 'Conta Principal',
    fundingSource: '',
    notes: '',
  };
}

function resolveDefaultDate(selectedMonth) {
  const currentMonth = getCurrentMonthKey();
  if (!selectedMonth || selectedMonth === currentMonth) {
    return toIsoDate(new Date());
  }
  return `${selectedMonth}-15`;
}

function resolveModalTitle(isEditing) {
  if (isEditing) return 'Editar Transação';
  return 'Nova Transação';
}

function resolveTypeTabClass(isSelected, kind) {
  if (isSelected && kind === 'income') {
    return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
  }
  if (isSelected && kind === 'expense') {
    return 'bg-rose-500/20 text-rose-300 border border-rose-500/30';
  }
  return 'text-neutral-400 hover:text-white';
}
