import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import {
  CATEGORIES,
  FUNDING_SOURCES,
  LEDGER_CATEGORIES,
} from '../domain/constants';
import { parseMonthKey } from '../domain/monthlyCashflow';

/**
 * Accessible dialog for creating or editing either an ExpectedIncome (mode="income")
 * or a PayableBill (mode="bill").
 */
export function CashflowItemModal({
  isOpen,
  mode,
  editingItem,
  selectedMonth,
  categories = CATEGORIES,
  onClose,
  onSaveIncome,
  onSaveBill,
}) {
  const [formData, setFormData] = useState(() =>
    buildInitialCashflowForm(mode, editingItem, selectedMonth)
  );
  const titleInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    setFormData(buildInitialCashflowForm(mode, editingItem, selectedMonth));
    setTimeout(() => titleInputRef.current?.focus(), 80);

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, mode, editingItem, selectedMonth, onClose]);

  if (!isOpen) return null;

  const isIncomeMode = mode === 'income';
  const modalTitle = resolveDialogTitle(isIncomeMode, Boolean(editingItem));

  const updateField = (fieldName, fieldValue) => {
    setFormData((previous) => ({ ...previous, [fieldName]: fieldValue }));
  };

  const handleSubmit = (formEvent) => {
    formEvent.preventDefault();
    const numericAmount = parseFloat(String(formData.amount).replace(',', '.'));
    const isValid =
      Boolean(formData.title.trim()) &&
      !isNaN(numericAmount) &&
      numericAmount > 0 &&
      Boolean(formData.date);

    if (!isValid) return;

    if (isIncomeMode) {
      onSaveIncome(
        {
          description: formData.title.trim(),
          amount: numericAmount,
          expectedDate: formData.date,
          fundingSource: formData.fundingSource,
          status: formData.status,
          isRecurring: formData.isRecurring,
        },
        editingItem?.id || null
      );
      return;
    }

    onSaveBill(
      {
        name: formData.title.trim(),
        amount: numericAmount,
        dueDate: formData.date,
        category: formData.category,
        cardMeta: formData.cardMeta.trim(),
        status: formData.status,
        isRecurring: formData.isRecurring,
        notes: formData.notes.trim(),
      },
      editingItem?.id || null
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
        aria-labelledby="cashflow-modal-title"
        onClick={(mouseEvent) => mouseEvent.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-md rounded-t-2xl sm:rounded-xl shadow-2xl p-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h2
              id="cashflow-modal-title"
              className="text-sm font-semibold text-white tracking-tight"
            >
              {modalTitle}
            </h2>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              {resolveDialogSubtitle(isIncomeMode)}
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
          <div>
            <label
              htmlFor="cashflow-form-title"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              {resolveTitleFieldLabel(isIncomeMode)}
            </label>
            <input
              id="cashflow-form-title"
              ref={titleInputRef}
              type="text"
              required
              maxLength={120}
              value={formData.title}
              onChange={(changeEvent) => updateField('title', changeEvent.target.value)}
              placeholder={resolveTitlePlaceholder(isIncomeMode)}
              className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cashflow-form-amount"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Valor (R$) *
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-neutral-500 font-mono">
                  R$
                </span>
                <input
                  id="cashflow-form-amount"
                  type="number"
                  min="0.01"
                  max="100000000"
                  step="0.01"
                  required
                  value={formData.amount}
                  onChange={(changeEvent) =>
                    updateField('amount', changeEvent.target.value)
                  }
                  placeholder="2500,00"
                  className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 pl-9 pr-2.5 text-xs text-white font-mono placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="cashflow-form-date"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                {resolveDateFieldLabel(isIncomeMode)}
              </label>
              <input
                id="cashflow-form-date"
                type="date"
                required
                value={formData.date}
                onChange={(changeEvent) => updateField('date', changeEvent.target.value)}
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
              />
            </div>
          </div>

          {isIncomeMode && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cashflow-form-source"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Origem
                </label>
                <select
                  id="cashflow-form-source"
                  value={formData.fundingSource}
                  onChange={(changeEvent) =>
                    updateField('fundingSource', changeEvent.target.value)
                  }
                  className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40"
                >
                  {FUNDING_SOURCES.map((source) => (
                    <option key={source} value={source}>
                      {source}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="cashflow-form-income-status"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Status
                </label>
                <select
                  id="cashflow-form-income-status"
                  value={formData.status}
                  onChange={(changeEvent) =>
                    updateField('status', changeEvent.target.value)
                  }
                  className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40"
                >
                  <option value="expected">Prevista</option>
                  <option value="received">Recebida</option>
                </select>
              </div>
            </div>
          )}

          {!isIncomeMode && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="cashflow-form-category"
                    className="block text-[11px] font-medium text-neutral-300 mb-1"
                  >
                    Categoria
                  </label>
                  <select
                    id="cashflow-form-category"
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
                    htmlFor="cashflow-form-bill-status"
                    className="block text-[11px] font-medium text-neutral-300 mb-1"
                  >
                    Status
                  </label>
                  <select
                    id="cashflow-form-bill-status"
                    value={formData.status}
                    onChange={(changeEvent) =>
                      updateField('status', changeEvent.target.value)
                    }
                    className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40"
                  >
                    <option value="pending">Pendente</option>
                    <option value="paid">Paga</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="cashflow-form-cardmeta"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Meio de Pagamento (opcional)
                </label>
                <input
                  id="cashflow-form-cardmeta"
                  type="text"
                  maxLength={80}
                  value={formData.cardMeta}
                  onChange={(changeEvent) =>
                    updateField('cardMeta', changeEvent.target.value)
                  }
                  placeholder="ex: Pix, Boleto, Nubank"
                  className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
                />
              </div>

              <div>
                <label
                  htmlFor="cashflow-form-notes"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Observações (opcional)
                </label>
                <input
                  id="cashflow-form-notes"
                  type="text"
                  maxLength={500}
                  value={formData.notes}
                  onChange={(changeEvent) =>
                    updateField('notes', changeEvent.target.value)
                  }
                  placeholder="ex: Referente ao mês anterior"
                  className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
                />
              </div>
            </>
          )}

          <label
            htmlFor="cashflow-form-recurring"
            className="flex items-center gap-2.5 p-2.5 rounded-lg bg-neutral-950/70 border border-white/[0.06] cursor-pointer text-xs text-neutral-300"
          >
            <input
              id="cashflow-form-recurring"
              type="checkbox"
              checked={formData.isRecurring}
              onChange={(changeEvent) =>
                updateField('isRecurring', changeEvent.target.checked)
              }
              className="rounded border-white/20 bg-neutral-900 text-emerald-500 focus:ring-emerald-500"
            />
            <span>Marcar como recorrente mensal (facilita repetir nos próximos meses)</span>
          </label>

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

export default CashflowItemModal;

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

function buildInitialCashflowForm(mode, editingItem, selectedMonth) {
  const defaultDate = resolveDefaultMonthDate(selectedMonth, mode);

  if (mode === 'income') {
    if (editingItem) {
      return {
        title: editingItem.description,
        amount: String(editingItem.amount),
        date: editingItem.expectedDate,
        fundingSource: editingItem.fundingSource || 'Salário',
        status: editingItem.status || 'expected',
        isRecurring: Boolean(editingItem.isRecurring),
        category: 'Outros',
        cardMeta: '',
        notes: '',
      };
    }

    return {
      title: '',
      amount: '',
      date: defaultDate,
      fundingSource: 'Salário',
      status: 'expected',
      isRecurring: true,
      category: 'Outros',
      cardMeta: '',
      notes: '',
    };
  }

  if (editingItem) {
    return {
      title: editingItem.name,
      amount: String(editingItem.amount),
      date: editingItem.dueDate,
      fundingSource: 'Salário',
      status: resolveEditableBillStatus(editingItem.status),
      isRecurring: Boolean(editingItem.isRecurring),
      category: editingItem.category || 'Outros',
      cardMeta: editingItem.cardMeta || '',
      notes: editingItem.notes || '',
    };
  }

  return {
    title: '',
    amount: '',
    date: defaultDate,
    fundingSource: 'Salário',
    status: 'pending',
    isRecurring: false,
    category: 'Outros',
    cardMeta: '',
    notes: '',
  };
}

function resolveEditableBillStatus(rawStatus) {
  if (rawStatus === 'paid') return 'paid';
  return 'pending';
}

function resolveDefaultMonthDate(selectedMonth, mode) {
  const [year, month] = parseMonthKey(selectedMonth);
  const monthStr = String(month).padStart(2, '0');
  if (mode === 'income') return `${year}-${monthStr}-05`;
  return `${year}-${monthStr}-10`;
}

function resolveDialogTitle(isIncomeMode, isEditing) {
  if (isIncomeMode && isEditing) return 'Editar Receita';
  if (isIncomeMode) return 'Nova Receita Prevista';
  if (isEditing) return 'Editar Conta a Pagar';
  return 'Nova Conta a Pagar';
}

function resolveDialogSubtitle(isIncomeMode) {
  if (isIncomeMode) {
    return 'Informe salário, freela ou outra entrada prevista para o mês';
  }
  return 'Cadastre aluguel, energia, internet, fatura ou conta avulsa';
}

function resolveTitleFieldLabel(isIncomeMode) {
  if (isIncomeMode) return 'Descrição da Receita *';
  return 'Nome da Conta *';
}

function resolveTitlePlaceholder(isIncomeMode) {
  if (isIncomeMode) return 'ex: Salário, Freelance Design, Dividendos...';
  return 'ex: Aluguel, Energia, Internet, Fatura Cartão...';
}

function resolveDateFieldLabel(isIncomeMode) {
  if (isIncomeMode) return 'Data Prevista *';
  return 'Vencimento *';
}
