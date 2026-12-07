import React, { useState, useEffect } from 'react';
import { X, ArrowUpDown } from 'lucide-react';
import { INVESTMENT_MOVEMENT_TYPES } from '../domain/investments';
import { toIsoDate } from '../domain/subscriptions';

/**
 * Accessible Wave 6 modal to record a deposit, withdrawal, or dividend on an asset.
 */
export function InvestmentMovementModal({
  isOpen,
  investment = null,
  onSaveMovement,
  onClose,
}) {
  const [movementType, setMovementType] = useState('deposit');
  const [amount, setAmount] = useState('');
  const [occurredDate, setOccurredDate] = useState(() => toIsoDate(new Date()));
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;

    setMovementType('deposit');
    setAmount('');
    setOccurredDate(toIsoDate(new Date()));
    setNotes('');
    setErrorMessage('');

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !investment) return null;

  const handleSubmit = (submitEvent) => {
    submitEvent.preventDefault();
    const parsedAmount = parseFloat(String(amount).replace(',', '.'));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMessage('Informe um valor maior que zero.');
      return;
    }

    onSaveMovement({
      investmentId: investment.id,
      movementType,
      amount: parsedAmount,
      occurredDate,
      notes,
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
        aria-labelledby="investment-movement-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-md rounded-t-2xl sm:rounded-xl shadow-2xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2 min-w-0">
            <ArrowUpDown className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="investment-movement-title"
                className="text-sm font-semibold text-white truncate"
              >
                Movimentar — {investment.name}
              </h2>
              <p className="text-[11px] text-neutral-400">
                Atualiza automaticamente o saldo do ativo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="min-h-[36px] min-w-[36px] rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="movement-type-select"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Tipo de movimentação
            </label>
            <select
              id="movement-type-select"
              value={movementType}
              onChange={(e) => {
                setMovementType(e.target.value);
                setErrorMessage('');
              }}
              className="w-full h-[38px] bg-neutral-950 border border-white/10 rounded-lg px-2.5 text-xs text-white focus:outline-none focus:border-emerald-500/60"
            >
              {INVESTMENT_MOVEMENT_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="movement-amount-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Valor (R$) *
              </label>
              <input
                id="movement-amount-input"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setErrorMessage('');
                }}
                placeholder="0,00"
                className="w-full min-h-[38px] bg-neutral-950 border border-white/10 rounded-lg px-3 text-xs font-mono text-white focus:outline-none focus:border-emerald-500/60"
              />
            </div>

            <div>
              <label
                htmlFor="movement-date-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Data
              </label>
              <input
                id="movement-date-input"
                type="date"
                required
                value={occurredDate}
                onChange={(e) => setOccurredDate(e.target.value)}
                className="w-full min-h-[38px] bg-neutral-950 border border-white/10 rounded-lg px-3 text-xs text-white focus:outline-none focus:border-emerald-500/60"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="movement-notes-input"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Observação (opcional)
            </label>
            <input
              id="movement-notes-input"
              type="text"
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Aporte mensal, dividendos"
              className="w-full min-h-[38px] bg-neutral-950 border border-white/10 rounded-lg px-3 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500/60"
            />
          </div>

          {errorMessage && (
            <p className="text-[11px] text-rose-400" role="alert">
              {errorMessage}
            </p>
          )}

          <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold text-neutral-950 bg-emerald-500 hover:bg-emerald-400 transition-colors"
            >
              Registrar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default InvestmentMovementModal;
