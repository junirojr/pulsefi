import React, { useState, useEffect, useRef } from 'react';
import { X, Users, CalendarClock, Receipt } from 'lucide-react';
import { toIsoDate } from '../domain/subscriptions';
import { getCurrentMonthKey } from '../domain/monthlyCashflow';

/**
 * Accessible modal for creating formal (installment) or informal (open-account) debts,
 * with inline quick-creation of a new counterparty when needed.
 */
export function DebtModal({
  isOpen,
  counterparties,
  selectedMonth,
  defaultCounterpartyId = '',
  onClose,
  onSaveDebt,
  onSaveCounterparty,
}) {
  const [formData, setFormData] = useState(() =>
    buildInitialDebtForm(counterparties, selectedMonth, defaultCounterpartyId)
  );
  const [inlinePersonName, setInlinePersonName] = useState('');
  const [isCreatingInlinePerson, setIsCreatingInlinePerson] = useState(
    () => counterparties.length === 0
  );
  const titleInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    setFormData(
      buildInitialDebtForm(counterparties, selectedMonth, defaultCounterpartyId)
    );
    setInlinePersonName('');
    setIsCreatingInlinePerson(counterparties.length === 0);
    setTimeout(() => titleInputRef.current?.focus(), 80);

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, counterparties, selectedMonth, defaultCounterpartyId, onClose]);

  if (!isOpen) return null;

  const isFormal = formData.kind === 'formal';
  const amountLabel = resolveAmountLabel(isFormal);

  const updateField = (fieldName, fieldValue) => {
    setFormData((previous) => ({ ...previous, [fieldName]: fieldValue }));
  };

  const handleSubmit = (formEvent) => {
    formEvent.preventDefault();
    const numericAmount = parseFloat(String(formData.amount).replace(',', '.'));
    const hasTitle = Boolean(formData.title.trim());

    let resolvedCounterpartyId = formData.counterpartyId;
    if (isCreatingInlinePerson) {
      if (!inlinePersonName.trim()) return;
      const createdPerson = onSaveCounterparty({
        name: inlinePersonName.trim(),
        phoneOrPix: '',
        notes: '',
      });
      resolvedCounterpartyId = createdPerson.id;
    }

    if (!resolvedCounterpartyId || !hasTitle) return;

    if (isFormal) {
      const parsedInstallments = parseInt(formData.installmentsCount, 10);
      const isValidFormal =
        !isNaN(numericAmount) &&
        numericAmount > 0 &&
        !isNaN(parsedInstallments) &&
        parsedInstallments >= 1 &&
        Boolean(formData.firstDueDate);
      if (!isValidFormal) return;

      onSaveDebt({
        counterpartyId: resolvedCounterpartyId,
        kind: 'formal',
        direction: formData.direction,
        title: formData.title.trim(),
        totalAmount: numericAmount,
        installmentsCount: parsedInstallments,
        firstDueDate: formData.firstDueDate,
        notes: formData.notes.trim(),
      });
      return;
    }

    const initialChargeAmount = resolveOptionalPositiveAmount(numericAmount);
    onSaveDebt({
      counterpartyId: resolvedCounterpartyId,
      kind: 'informal',
      direction: formData.direction,
      title: formData.title.trim(),
      totalAmount: initialChargeAmount,
      initialChargeAmount,
      installmentsCount: 1,
      firstDueDate: formData.firstDueDate || toIsoDate(new Date()),
      notes: formData.notes.trim(),
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="debt-modal-title"
        onClick={(mouseEvent) => mouseEvent.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-md rounded-t-2xl sm:rounded-xl shadow-2xl p-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h2
              id="debt-modal-title"
              className="text-sm font-semibold text-white tracking-tight"
            >
              Nova Dívida / Acordo
            </h2>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Controle parcelas formais ou conta aberta com outra pessoa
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
          {/* Direction toggle: Eu devo vs Me devem */}
          <div
            role="group"
            aria-label="Direção da dívida"
            className="grid grid-cols-2 gap-1.5 bg-neutral-950 p-1 rounded-lg border border-white/[0.06]"
          >
            <button
              type="button"
              aria-pressed={formData.direction === 'owe'}
              onClick={() => updateField('direction', 'owe')}
              className={`min-h-[38px] rounded-md text-xs font-medium transition-colors ${resolveDirectionClass(
                formData.direction === 'owe',
                'owe'
              )}`}
            >
              Eu devo
            </button>
            <button
              type="button"
              aria-pressed={formData.direction === 'owed'}
              onClick={() => updateField('direction', 'owed')}
              className={`min-h-[38px] rounded-md text-xs font-medium transition-colors ${resolveDirectionClass(
                formData.direction === 'owed',
                'owed'
              )}`}
            >
              Me devem
            </button>
          </div>

          {/* Kind toggle: Formal vs Informal */}
          <div
            role="group"
            aria-label="Tipo de dívida"
            className="grid grid-cols-2 gap-1.5 bg-neutral-950 p-1 rounded-lg border border-white/[0.06]"
          >
            <button
              type="button"
              aria-pressed={isFormal}
              onClick={() => updateField('kind', 'formal')}
              className={`min-h-[36px] rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${resolveNeutralPillClass(
                isFormal
              )}`}
            >
              <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
              Formal (Parcelada)
            </button>
            <button
              type="button"
              aria-pressed={!isFormal}
              onClick={() => updateField('kind', 'informal')}
              className={`min-h-[36px] rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${resolveNeutralPillClass(
                !isFormal
              )}`}
            >
              <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
              Informal (Aberta)
            </button>
          </div>

          {/* Counterparty */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor={resolveCounterpartyFieldId(isCreatingInlinePerson)}
                className="block text-[11px] font-medium text-neutral-300"
              >
                Pessoa / Contraparte
              </label>
              {counterparties.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setIsCreatingInlinePerson((previous) => !previous)
                  }
                  className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium"
                >
                  {resolveInlineToggleLabel(isCreatingInlinePerson)}
                </button>
              )}
            </div>

            {isCreatingInlinePerson && (
              <input
                id="debt-inline-person"
                type="text"
                required
                maxLength={120}
                value={inlinePersonName}
                onChange={(changeEvent) =>
                  setInlinePersonName(changeEvent.target.value)
                }
                placeholder="Ex: João Silva, Banco Inter..."
                className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/30"
              />
            )}

            {!isCreatingInlinePerson && (
              <select
                id="debt-counterparty-select"
                required
                value={formData.counterpartyId}
                onChange={(changeEvent) =>
                  updateField('counterpartyId', changeEvent.target.value)
                }
                className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white focus:outline-none focus:border-white/30"
              >
                {counterparties.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Title */}
          <div>
            <label
              htmlFor="debt-title-input"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Descrição / Motivo
            </label>
            <input
              ref={titleInputRef}
              id="debt-title-input"
              type="text"
              required
              maxLength={120}
              value={formData.title}
              onChange={(changeEvent) =>
                updateField('title', changeEvent.target.value)
              }
              placeholder={resolveTitlePlaceholder(isFormal)}
              className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/30"
            />
          </div>

          {/* Amount + Installments */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="debt-amount-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                {amountLabel}
              </label>
              <input
                id="debt-amount-input"
                type="number"
                step="0.01"
                min={resolveMinAmount(isFormal)}
                required={isFormal}
                value={formData.amount}
                onChange={(changeEvent) =>
                  updateField('amount', changeEvent.target.value)
                }
                placeholder="0,00"
                className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/30"
              />
            </div>

            {isFormal && (
              <div>
                <label
                  htmlFor="debt-installments-input"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Nº de parcelas
                </label>
                <input
                  id="debt-installments-input"
                  type="number"
                  min="1"
                  max="360"
                  required
                  value={formData.installmentsCount}
                  onChange={(changeEvent) =>
                    updateField('installmentsCount', changeEvent.target.value)
                  }
                  className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-white/30"
                />
              </div>
            )}

            {!isFormal && (
              <div>
                <label
                  htmlFor="debt-start-date-input"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Data inicial
                </label>
                <input
                  id="debt-start-date-input"
                  type="date"
                  required
                  value={formData.firstDueDate}
                  onChange={(changeEvent) =>
                    updateField('firstDueDate', changeEvent.target.value)
                  }
                  className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white focus:outline-none focus:border-white/30"
                />
              </div>
            )}
          </div>

          {isFormal && (
            <div>
              <label
                htmlFor="debt-first-due-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Vencimento da 1ª parcela
              </label>
              <input
                id="debt-first-due-input"
                type="date"
                required
                value={formData.firstDueDate}
                onChange={(changeEvent) =>
                  updateField('firstDueDate', changeEvent.target.value)
                }
                className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white focus:outline-none focus:border-white/30"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="debt-notes-input"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Observações (opcional)
            </label>
            <input
              id="debt-notes-input"
              type="text"
              maxLength={500}
              value={formData.notes}
              onChange={(changeEvent) =>
                updateField('notes', changeEvent.target.value)
              }
              placeholder="Detalhes do combinado, chave Pix..."
              className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/30"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-xs font-medium text-neutral-300 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-lg bg-white hover:bg-neutral-200 text-neutral-950 text-xs font-semibold transition-colors"
            >
              Salvar Dívida
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Accessible dialog for creating or editing a counterparty (person/entity).
 */
export function CounterpartyModal({
  isOpen,
  editingCounterparty,
  onClose,
  onSave,
}) {
  const [name, setName] = useState('');
  const [phoneOrPix, setPhoneOrPix] = useState('');
  const [notes, setNotes] = useState('');
  const nameInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    setName(editingCounterparty?.name || '');
    setPhoneOrPix(editingCounterparty?.phoneOrPix || '');
    setNotes(editingCounterparty?.notes || '');
    setTimeout(() => nameInputRef.current?.focus(), 80);

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, editingCounterparty, onClose]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingCounterparty);

  const handleSubmit = (formEvent) => {
    formEvent.preventDefault();
    if (!name.trim()) return;

    onSave(
      {
        name: name.trim(),
        phoneOrPix: phoneOrPix.trim(),
        notes: notes.trim(),
      },
      editingCounterparty?.id || null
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
        aria-labelledby="counterparty-modal-title"
        onClick={(mouseEvent) => mouseEvent.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-md rounded-t-2xl sm:rounded-xl shadow-2xl p-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <h2
              id="counterparty-modal-title"
              className="text-sm font-semibold text-white"
            >
              {resolveCounterpartyModalTitle(isEditing)}
            </h2>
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
              htmlFor="counterparty-name-input"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Nome da pessoa / entidade
            </label>
            <input
              ref={nameInputRef}
              id="counterparty-name-input"
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(changeEvent) => setName(changeEvent.target.value)}
              placeholder="Ex: Ana Paula, Bruno, Banco..."
              className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/30"
            />
          </div>

          <div>
            <label
              htmlFor="counterparty-pix-input"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Telefone ou Pix (opcional)
            </label>
            <input
              id="counterparty-pix-input"
              type="text"
              maxLength={120}
              value={phoneOrPix}
              onChange={(changeEvent) => setPhoneOrPix(changeEvent.target.value)}
              placeholder="Ex: (11) 99999-0000 ou chave Pix"
              className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/30"
            />
          </div>

          <div>
            <label
              htmlFor="counterparty-notes-input"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Observações (opcional)
            </label>
            <input
              id="counterparty-notes-input"
              type="text"
              maxLength={500}
              value={notes}
              onChange={(changeEvent) => setNotes(changeEvent.target.value)}
              placeholder="Notas rápidas..."
              className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/30"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-xs font-medium text-neutral-300 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-lg bg-white hover:bg-neutral-200 text-neutral-950 text-xs font-semibold transition-colors"
            >
              Salvar Pessoa
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/**
 * Accessible dialog for recording a charge or payment on an informal debt.
 */
export function DebtEntryModal({
  isOpen,
  debt,
  initialEntryType = 'payment',
  onClose,
  onSave,
}) {
  const [entryType, setEntryType] = useState(initialEntryType);
  const [amount, setAmount] = useState('');
  const [occurredDate, setOccurredDate] = useState(() => toIsoDate(new Date()));
  const [notes, setNotes] = useState('');
  const amountInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    setEntryType(initialEntryType);
    setAmount('');
    setOccurredDate(toIsoDate(new Date()));
    setNotes('');
    setTimeout(() => amountInputRef.current?.focus(), 80);

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, initialEntryType, onClose]);

  if (!isOpen || !debt) return null;

  const handleSubmit = (formEvent) => {
    formEvent.preventDefault();
    const numericAmount = parseFloat(String(amount).replace(',', '.'));
    if (isNaN(numericAmount) || numericAmount <= 0 || !occurredDate) return;

    onSave({
      debtId: debt.id,
      entryType,
      amount: numericAmount,
      occurredDate,
      notes: notes.trim(),
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="debt-entry-modal-title"
        onClick={(mouseEvent) => mouseEvent.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-md rounded-t-2xl sm:rounded-xl shadow-2xl p-5"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h2
              id="debt-entry-modal-title"
              className="text-sm font-semibold text-white"
            >
              Lançamento em &ldquo;{debt.title}&rdquo;
            </h2>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Pagamentos abatem o saldo e entram no Extrato automaticamente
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
          <div
            role="group"
            aria-label="Tipo de lançamento"
            className="grid grid-cols-2 gap-1.5 bg-neutral-950 p-1 rounded-lg border border-white/[0.06]"
          >
            <button
              type="button"
              aria-pressed={entryType === 'payment'}
              onClick={() => setEntryType('payment')}
              className={`min-h-[36px] rounded-md text-xs font-medium transition-colors ${resolveEntryPillClass(
                entryType === 'payment',
                'payment'
              )}`}
            >
              Pagamento / Abatimento
            </button>
            <button
              type="button"
              aria-pressed={entryType === 'charge'}
              onClick={() => setEntryType('charge')}
              className={`min-h-[36px] rounded-md text-xs font-medium transition-colors ${resolveEntryPillClass(
                entryType === 'charge',
                'charge'
              )}`}
            >
              Nova Cobrança (+)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="debt-entry-amount-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Valor (R$)
              </label>
              <input
                ref={amountInputRef}
                id="debt-entry-amount-input"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(changeEvent) => setAmount(changeEvent.target.value)}
                placeholder="0,00"
                className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/30"
              />
            </div>

            <div>
              <label
                htmlFor="debt-entry-date-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Data
              </label>
              <input
                id="debt-entry-date-input"
                type="date"
                required
                value={occurredDate}
                onChange={(changeEvent) =>
                  setOccurredDate(changeEvent.target.value)
                }
                className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white focus:outline-none focus:border-white/30"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="debt-entry-notes-input"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Descrição / Nota (opcional)
            </label>
            <input
              id="debt-entry-notes-input"
              type="text"
              maxLength={500}
              value={notes}
              onChange={(changeEvent) => setNotes(changeEvent.target.value)}
              placeholder="Ex: Pix enviado, jantar dividido..."
              className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/30"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-4 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-xs font-medium text-neutral-300 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-lg bg-white hover:bg-neutral-200 text-neutral-950 text-xs font-semibold transition-colors"
            >
              Registrar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default DebtModal;

function buildInitialDebtForm(counterparties, selectedMonth, defaultCounterpartyId) {
  const monthKey = selectedMonth || getCurrentMonthKey();
  const todayDay = String(new Date().getDate()).padStart(2, '0');
  const firstCounterpartyId = counterparties[0]?.id || '';

  return {
    counterpartyId: defaultCounterpartyId || firstCounterpartyId,
    kind: 'formal',
    direction: 'owe',
    title: '',
    amount: '',
    installmentsCount: '1',
    firstDueDate: `${monthKey}-${todayDay}`,
    notes: '',
  };
}

function resolveDirectionClass(isSelected, direction) {
  if (!isSelected) return 'text-neutral-400 hover:text-white';
  if (direction === 'owed') return 'bg-emerald-500 text-neutral-950 font-semibold';
  return 'bg-rose-500 text-white font-semibold';
}

function resolveNeutralPillClass(isSelected) {
  if (isSelected) return 'bg-white text-neutral-950 shadow-sm';
  return 'text-neutral-400 hover:text-white';
}

function resolveEntryPillClass(isSelected, entryType) {
  if (!isSelected) return 'text-neutral-400 hover:text-white';
  if (entryType === 'payment') return 'bg-emerald-500 text-neutral-950 font-semibold';
  return 'bg-amber-400 text-neutral-950 font-semibold';
}

function resolveAmountLabel(isFormal) {
  if (isFormal) return 'Valor total (R$)';
  return 'Saldo inicial (opcional)';
}

function resolveMinAmount(isFormal) {
  if (isFormal) return '0.01';
  return '0';
}

function resolveTitlePlaceholder(isFormal) {
  if (isFormal) return 'Ex: Notebook 10x, Empréstimo...';
  return 'Ex: Rateio viagens, Almoços...';
}

function resolveInlineToggleLabel(isCreatingInlinePerson) {
  if (isCreatingInlinePerson) return 'Selecionar existente';
  return '+ Nova pessoa';
}

function resolveCounterpartyFieldId(isCreatingInlinePerson) {
  if (isCreatingInlinePerson) return 'debt-inline-person';
  return 'debt-counterparty-select';
}

function resolveCounterpartyModalTitle(isEditing) {
  if (isEditing) return 'Editar Pessoa / Contraparte';
  return 'Nova Pessoa / Contraparte';
}

function resolveOptionalPositiveAmount(numericAmount) {
  if (isNaN(numericAmount) || numericAmount <= 0) return 0;
  return numericAmount;
}
