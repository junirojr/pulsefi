import React, { useState, useEffect } from 'react';
import { X, CreditCard } from 'lucide-react';
import { CARD_BRANDS, CARD_COLORS } from '../domain/creditCards';

/**
 * Modal for creating or editing a credit card (limit, closing/due days, brand).
 */
export function CreditCardModal({ isOpen, editingCard, onClose, onSave }) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('Mastercard');
  const [lastFour, setLastFour] = useState('');
  const [creditLimit, setCreditLimit] = useState('');
  const [closingDay, setClosingDay] = useState('5');
  const [dueDay, setDueDay] = useState('12');
  const [color, setColor] = useState(CARD_COLORS[0]);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingCard) {
      setName(editingCard.name || '');
      setBrand(editingCard.brand || 'Mastercard');
      setLastFour(editingCard.lastFour || '');
      setCreditLimit(String(editingCard.creditLimit || ''));
      setClosingDay(String(editingCard.closingDay || 5));
      setDueDay(String(editingCard.dueDay || 12));
      setColor(editingCard.color || CARD_COLORS[0]);
      setNotes(editingCard.notes || '');
      return;
    }

    setName('');
    setBrand('Mastercard');
    setLastFour('');
    setCreditLimit('');
    setClosingDay('5');
    setDueDay('12');
    setColor(CARD_COLORS[0]);
    setNotes('');
  }, [isOpen, editingCard]);

  if (!isOpen) return null;

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;

    const parsedLimit = parseFloat(String(creditLimit).replace(',', '.')) || 0;
    onSave(
      {
        name: trimmedName,
        brand,
        lastFour: lastFour.replace(/\D/g, '').slice(0, 4),
        creditLimit: parsedLimit,
        closingDay: Number(closingDay) || 5,
        dueDay: Number(dueDay) || 12,
        color,
        notes: notes.trim(),
      },
      editingCard?.id || null
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Gerenciar cartão de crédito"
    >
      <div className="bg-neutral-900 border border-white/10 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.07]">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-violet-400" aria-hidden="true" />
            {resolveModalTitle(editingCard)}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs text-neutral-400 mb-1">
              Nome do Cartão *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex: Nubank Ultravioleta, Inter Black"
              className="w-full bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                Bandeira
              </label>
              <select
                value={brand}
                onChange={(event) => setBrand(event.target.value)}
                className="w-full bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                {CARD_BRANDS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                Últimos 4 dígitos
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={lastFour}
                onChange={(event) => setLastFour(event.target.value)}
                placeholder="4242"
                className="w-full bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1">
              Limite Total (R$) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={creditLimit}
              onChange={(event) => setCreditLimit(event.target.value)}
              placeholder="5000.00"
              className="w-full bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                Dia de Fechamento (1-28)
              </label>
              <input
                type="number"
                min="1"
                max="28"
                required
                value={closingDay}
                onChange={(event) => setClosingDay(event.target.value)}
                className="w-full bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-400 mb-1">
                Dia de Vencimento (1-28)
              </label>
              <input
                type="number"
                min="1"
                max="28"
                required
                value={dueDay}
                onChange={(event) => setDueDay(event.target.value)}
                className="w-full bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-neutral-400 mb-1.5">Cor</label>
            <div className="flex items-center gap-2">
              {CARD_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Cor ${swatch}`}
                  className={`w-6 h-6 rounded-full transition-transform ${resolveSwatchRing(
                    color === swatch
                  )}`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-neutral-300 hover:bg-white/[0.06]"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-neutral-950 transition-colors"
            >
              Salvar Cartão
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function resolveModalTitle(editingCard) {
  if (editingCard) return 'Editar Cartão';
  return 'Novo Cartão de Crédito';
}

function resolveSwatchRing(isSelected) {
  if (isSelected) return 'ring-2 ring-white scale-110';
  return 'opacity-70 hover:opacity-100';
}
