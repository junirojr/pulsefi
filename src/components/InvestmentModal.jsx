import React, { useState, useEffect } from 'react';
import { X, TrendingUp } from 'lucide-react';
import { ASSET_CLASSES } from '../domain/investments';

/**
 * Accessible Wave 6 modal to create or edit an investment asset.
 */
export function InvestmentModal({
  isOpen,
  editingInvestment = null,
  onSave,
  onClose,
}) {
  const [formData, setFormData] = useState(() =>
    buildInitialForm(editingInvestment)
  );
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;

    setFormData(buildInitialForm(editingInvestment));
    setErrorMessage('');

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, editingInvestment, onClose]);

  if (!isOpen) return null;

  const updateField = (field, value) => {
    setFormData((previous) => ({ ...previous, [field]: value }));
    setErrorMessage('');
  };

  const handleSubmit = (submitEvent) => {
    submitEvent.preventDefault();
    const trimmedName = String(formData.name || '').trim();
    if (!trimmedName) {
      setErrorMessage('Informe o nome do investimento.');
      return;
    }

    const invested = parseFloat(String(formData.investedAmount).replace(',', '.'));
    const current = parseFloat(String(formData.currentValue).replace(',', '.'));
    const quantity = parseFloat(String(formData.quantity || '0').replace(',', '.'));

    if (isNaN(invested) || invested < 0) {
      setErrorMessage('Informe um valor aportado válido.');
      return;
    }

    const safeCurrent = resolveValidCurrentValue(current, invested);

    onSave(
      {
        name: trimmedName,
        ticker: String(formData.ticker || '').trim().toUpperCase(),
        assetClass: formData.assetClass,
        institution: String(formData.institution || '').trim(),
        quantity: resolveValidQuantity(quantity),
        investedAmount: invested,
        currentValue: safeCurrent,
        liquidity: formData.liquidity,
        maturityDate: formData.maturityDate,
        notes: formData.notes,
      },
      editingInvestment?.id || null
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
        aria-labelledby="investment-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-lg rounded-t-2xl sm:rounded-xl shadow-2xl p-5 max-h-[90vh] overflow-y-auto space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <h2
              id="investment-modal-title"
              className="text-sm font-semibold text-white"
            >
              {resolveModalTitle(editingInvestment)}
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

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="investment-name-input"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Nome do ativo *
            </label>
            <input
              id="investment-name-input"
              type="text"
              maxLength={120}
              required
              value={formData.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="Ex: RDB Nubank 100% CDI, PETR4, Bitcoin"
              className="w-full min-h-[38px] bg-neutral-950 border border-white/10 rounded-lg px-3 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500/60"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="investment-class-select"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Classe
              </label>
              <select
                id="investment-class-select"
                value={formData.assetClass}
                onChange={(e) => updateField('assetClass', e.target.value)}
                className="w-full h-[38px] bg-neutral-950 border border-white/10 rounded-lg px-2.5 text-xs text-white focus:outline-none focus:border-emerald-500/60"
              >
                {ASSET_CLASSES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="investment-institution-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Instituição / Corretora
              </label>
              <input
                id="investment-institution-input"
                type="text"
                maxLength={80}
                value={formData.institution}
                onChange={(e) => updateField('institution', e.target.value)}
                placeholder="Ex: Nubank, Inter, XP, Binance"
                className="w-full min-h-[38px] bg-neutral-950 border border-white/10 rounded-lg px-3 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="investment-invested-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Total aportado (R$) *
              </label>
              <input
                id="investment-invested-input"
                type="number"
                step="0.01"
                min="0"
                required
                value={formData.investedAmount}
                onChange={(e) => updateField('investedAmount', e.target.value)}
                placeholder="0,00"
                className="w-full min-h-[38px] bg-neutral-950 border border-white/10 rounded-lg px-3 text-xs font-mono text-white focus:outline-none focus:border-emerald-500/60"
              />
            </div>

            <div>
              <label
                htmlFor="investment-current-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Valor atual (R$)
              </label>
              <input
                id="investment-current-input"
                type="number"
                step="0.01"
                min="0"
                value={formData.currentValue}
                onChange={(e) => updateField('currentValue', e.target.value)}
                placeholder="Igual ao aportado"
                className="w-full min-h-[38px] bg-neutral-950 border border-white/10 rounded-lg px-3 text-xs font-mono text-white focus:outline-none focus:border-emerald-500/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="investment-ticker-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Ticker (cotação online)
              </label>
              <input
                id="investment-ticker-input"
                type="text"
                maxLength={20}
                value={formData.ticker}
                onChange={(e) => updateField('ticker', e.target.value)}
                placeholder="Ex: PETR4, MXRF11, BTC"
                className="w-full min-h-[38px] bg-neutral-950 border border-white/10 rounded-lg px-3 text-xs font-mono uppercase text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500/60"
              />
            </div>

            <div>
              <label
                htmlFor="investment-quantity-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Quantidade (opcional)
              </label>
              <input
                id="investment-quantity-input"
                type="number"
                step="any"
                min="0"
                value={formData.quantity}
                onChange={(e) => updateField('quantity', e.target.value)}
                placeholder="Ex: 10 ou 0.015"
                className="w-full min-h-[38px] bg-neutral-950 border border-white/10 rounded-lg px-3 text-xs font-mono text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="investment-liquidity-select"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Liquidez
              </label>
              <select
                id="investment-liquidity-select"
                value={formData.liquidity}
                onChange={(e) => updateField('liquidity', e.target.value)}
                className="w-full h-[38px] bg-neutral-950 border border-white/10 rounded-lg px-2.5 text-xs text-white focus:outline-none focus:border-emerald-500/60"
              >
                <option value="diaria">Liquidez diária</option>
                <option value="vencimento">No vencimento</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="investment-maturity-input"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Vencimento (opcional)
              </label>
              <input
                id="investment-maturity-input"
                type="date"
                value={formData.maturityDate}
                onChange={(e) => updateField('maturityDate', e.target.value)}
                className="w-full min-h-[38px] bg-neutral-950 border border-white/10 rounded-lg px-3 text-xs text-white focus:outline-none focus:border-emerald-500/60"
              />
            </div>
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
              className="min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold text-neutral-950 bg-white hover:bg-neutral-200 transition-colors"
            >
              Salvar ativo
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function buildInitialForm(editing) {
  if (editing) {
    return {
      name: editing.name || '',
      ticker: editing.ticker || '',
      assetClass: editing.assetClass || 'renda_fixa',
      institution: editing.institution || '',
      quantity: formatOptionalQuantityInput(editing.quantity),
      investedAmount: String(editing.investedAmount ?? ''),
      currentValue: String(editing.currentValue ?? ''),
      liquidity: editing.liquidity || 'diaria',
      maturityDate: editing.maturityDate || '',
      notes: editing.notes || '',
    };
  }
  return {
    name: '',
    ticker: '',
    assetClass: 'renda_fixa',
    institution: '',
    quantity: '',
    investedAmount: '',
    currentValue: '',
    liquidity: 'diaria',
    maturityDate: '',
    notes: '',
  };
}

function resolveModalTitle(editing) {
  if (editing) return 'Editar Investimento';
  return 'Novo Investimento';
}

function resolveValidCurrentValue(parsedCurrent, fallbackInvested) {
  if (Number.isFinite(parsedCurrent) && parsedCurrent >= 0) {
    return parsedCurrent;
  }
  return fallbackInvested;
}

function resolveValidQuantity(parsedQuantity) {
  if (Number.isFinite(parsedQuantity) && parsedQuantity > 0) {
    return parsedQuantity;
  }
  return 0;
}

function formatOptionalQuantityInput(quantity) {
  if (quantity > 0) return String(quantity);
  return '';
}

export default InvestmentModal;
