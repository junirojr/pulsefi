import React, { useState, useEffect, useRef } from 'react';
import { X, Target, Shield } from 'lucide-react';

/**
 * Accessible modal for creating or editing a Savings Goal / Emergency Reserve.
 */
export function GoalModal({ isOpen, editingGoal, onClose, onSave }) {
  const [formData, setFormData] = useState(() => buildInitialGoalForm(editingGoal));
  const nameInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    setFormData(buildInitialGoalForm(editingGoal));
    setTimeout(() => nameInputRef.current?.focus(), 80);

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, editingGoal, onClose]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingGoal);

  const updateField = (fieldName, fieldValue) => {
    setFormData((previous) => ({ ...previous, [fieldName]: fieldValue }));
  };

  const handleSubmit = (formEvent) => {
    formEvent.preventDefault();
    const targetAmount = parseFloat(String(formData.targetAmount).replace(',', '.'));
    const currentAmount =
      parseFloat(String(formData.currentAmount || '0').replace(',', '.')) || 0;
    const monthlyContribution =
      parseFloat(String(formData.monthlyContribution || '0').replace(',', '.')) ||
      0;

    if (!formData.name.trim() || isNaN(targetAmount) || targetAmount <= 0) return;

    onSave(
      {
        name: formData.name.trim(),
        kind: formData.kind,
        targetAmount,
        currentAmount: Math.max(0, currentAmount),
        monthlyContribution: Math.max(0, monthlyContribution),
        targetDate: formData.targetDate || null,
        notes: formData.notes.trim(),
      },
      editingGoal?.id || null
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
        aria-labelledby="goal-modal-title"
        onClick={(mouseEvent) => mouseEvent.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-md rounded-t-2xl sm:rounded-xl shadow-2xl p-5 max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h2
              id="goal-modal-title"
              className="text-sm font-semibold text-white tracking-tight"
            >
              {resolveGoalModalTitle(isEditing)}
            </h2>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Acompanhe sua reserva ou objetivo conectado à Sobra Prevista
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
            aria-label="Tipo de meta"
            className="grid grid-cols-2 gap-1.5 bg-neutral-950 p-1 rounded-lg border border-white/[0.06]"
          >
            <button
              type="button"
              aria-pressed={formData.kind === 'reserve'}
              onClick={() => updateField('kind', 'reserve')}
              className={`min-h-[36px] rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${resolveGoalKindClass(
                formData.kind === 'reserve'
              )}`}
            >
              <Shield className="w-3.5 h-3.5" aria-hidden="true" />
              Reserva de Emergência
            </button>
            <button
              type="button"
              aria-pressed={formData.kind === 'goal'}
              onClick={() => updateField('kind', 'goal')}
              className={`min-h-[36px] rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${resolveGoalKindClass(
                formData.kind === 'goal'
              )}`}
            >
              <Target className="w-3.5 h-3.5" aria-hidden="true" />
              Objetivo / Compra
            </button>
          </div>

          <div>
            <label
              htmlFor="goal-name-input"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Nome da meta
            </label>
            <input
              ref={nameInputRef}
              id="goal-name-input"
              type="text"
              required
              maxLength={120}
              value={formData.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Ex: Reserva 6 meses, Viagem..."
              className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/30"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="goal-target-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Valor alvo (R$)
              </label>
              <input
                id="goal-target-input"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={formData.targetAmount}
                onChange={(e) => updateField('targetAmount', e.target.value)}
                placeholder="10000,00"
                className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-white/30"
              />
            </div>

            <div>
              <label
                htmlFor="goal-current-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Já guardado (R$)
              </label>
              <input
                id="goal-current-input"
                type="number"
                step="0.01"
                min="0"
                value={formData.currentAmount}
                onChange={(e) => updateField('currentAmount', e.target.value)}
                placeholder="0,00"
                className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-white/30"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="goal-contribution-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Aporte mensal (R$)
              </label>
              <input
                id="goal-contribution-input"
                type="number"
                step="0.01"
                min="0"
                value={formData.monthlyContribution}
                onChange={(e) =>
                  updateField('monthlyContribution', e.target.value)
                }
                placeholder="500,00"
                className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-white/30"
              />
            </div>

            <div>
              <label
                htmlFor="goal-date-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Prazo (opcional)
              </label>
              <input
                id="goal-date-input"
                type="date"
                value={formData.targetDate}
                onChange={(e) => updateField('targetDate', e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white focus:outline-none focus:border-white/30"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="goal-notes-input"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Observações (opcional)
            </label>
            <input
              id="goal-notes-input"
              type="text"
              maxLength={500}
              value={formData.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              placeholder="Ex: CDB liquidez diária..."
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
              Salvar Meta
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default GoalModal;

function buildInitialGoalForm(editingGoal) {
  if (editingGoal) {
    return {
      name: editingGoal.name || '',
      kind: editingGoal.kind || 'reserve',
      targetAmount: String(editingGoal.targetAmount || ''),
      currentAmount: String(editingGoal.currentAmount || '0'),
      monthlyContribution: String(editingGoal.monthlyContribution || '0'),
      targetDate: editingGoal.targetDate || '',
      notes: editingGoal.notes || '',
    };
  }
  return {
    name: '',
    kind: 'reserve',
    targetAmount: '',
    currentAmount: '0',
    monthlyContribution: '',
    targetDate: '',
    notes: '',
  };
}

function resolveGoalModalTitle(isEditing) {
  if (isEditing) return 'Editar Meta / Reserva';
  return 'Nova Meta / Reserva';
}

function resolveGoalKindClass(isSelected) {
  if (isSelected) return 'bg-white text-neutral-950 shadow-sm';
  return 'text-neutral-400 hover:text-white';
}
