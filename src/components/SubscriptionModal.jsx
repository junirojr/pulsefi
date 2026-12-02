import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { CATEGORIES, CURRENCIES, DEFAULT_PAYMENT_METHOD } from '../domain/constants';
import { formatCurrency, formatRateBR } from '../domain/formatters';
import { getOffsetDate } from '../domain/subscriptions';

/**
 * Accessible dialog / mobile bottom sheet for creating or editing a subscription.
 */
export function SubscriptionModal({
  isOpen,
  editingSub,
  defaultWorkspace,
  usdRate,
  onClose,
  onSave,
}) {
  const [formData, setFormData] = useState(() =>
    buildInitialForm(editingSub, defaultWorkspace)
  );
  const nameInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    setFormData(buildInitialForm(editingSub, defaultWorkspace));
    if (!editingSub) {
      setTimeout(() => nameInputRef.current?.focus(), 80);
    }

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, editingSub, defaultWorkspace, onClose]);

  if (!isOpen) return null;

  const updateField = (fieldName, fieldValue) => {
    setFormData((previous) => ({ ...previous, [fieldName]: fieldValue }));
  };

  const handleSubmit = (formEvent) => {
    formEvent.preventDefault();
    const numericPrice = parseFloat(String(formData.price).replace(',', '.'));
    const isValidForm =
      Boolean(formData.name.trim()) &&
      !isNaN(numericPrice) &&
      numericPrice > 0 &&
      Boolean(formData.dueDate);

    if (!isValidForm) return;

    onSave(
      {
        ...formData,
        name: formData.name.trim(),
        price: numericPrice,
        cardMeta: formData.cardMeta.trim() || DEFAULT_PAYMENT_METHOD,
      },
      editingSub?.id || null
    );
  };

  const modalTitle = resolveModalTitle(editingSub);
  const currencyPrefix = resolveCurrencyPrefix(formData.currency);
  const showUsdPreview =
    formData.currency === 'USD' && Number(formData.price) > 0;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="subscription-modal-title"
        onClick={(mouseEvent) => mouseEvent.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-md rounded-t-2xl sm:rounded-xl shadow-2xl p-5 overflow-hidden transform transition-all max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 sm:hidden" />
              <h2
                id="subscription-modal-title"
                className="text-sm font-semibold text-white tracking-tight"
              >
                {modalTitle}
              </h2>
            </div>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Cadastre o serviço, moeda, workspace e ciclo de cobrança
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
              htmlFor="sub-form-name"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Nome do Serviço *
            </label>
            <input
              id="sub-form-name"
              ref={nameInputRef}
              type="text"
              required
              maxLength={80}
              value={formData.name}
              onChange={(changeEvent) =>
                updateField('name', changeEvent.target.value)
              }
              placeholder="ex: Spotify, GitHub Copilot, Figma..."
              className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
            />
          </div>

          <fieldset className="grid grid-cols-12 gap-2.5">
            <legend className="sr-only">Valor, moeda e frequência</legend>
            <div className="col-span-5">
              <label
                htmlFor="sub-form-price"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Valor *
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-neutral-500 font-mono">
                  {currencyPrefix}
                </span>
                <input
                  id="sub-form-price"
                  type="number"
                  min="0.01"
                  max="10000000"
                  step="0.01"
                  required
                  value={formData.price}
                  onChange={(changeEvent) =>
                    updateField('price', changeEvent.target.value)
                  }
                  placeholder="34,90"
                  className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 pl-9 pr-2.5 text-xs text-white font-mono placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
                />
              </div>
            </div>

            <div className="col-span-3">
              <label
                htmlFor="sub-form-currency"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Moeda
              </label>
              <select
                id="sub-form-currency"
                value={formData.currency}
                onChange={(changeEvent) =>
                  updateField('currency', changeEvent.target.value)
                }
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-2 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
              >
                {CURRENCIES.map((currencyOption) => (
                  <option key={currencyOption.id} value={currencyOption.id}>
                    {currencyOption.id}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-4">
              <label
                htmlFor="sub-form-cycle"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Frequência
              </label>
              <select
                id="sub-form-cycle"
                value={formData.cycle}
                onChange={(changeEvent) =>
                  updateField('cycle', changeEvent.target.value)
                }
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-2.5 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
              >
                <option value="monthly">Mensal</option>
                <option value="annual">Anual</option>
              </select>
            </div>
          </fieldset>

          {showUsdPreview && (
            <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between text-[11px]">
              <span className="text-emerald-300">
                Conversão estimada (R$ {formatRateBR(usdRate)})
              </span>
              <span className="font-mono font-semibold text-white">
                {formatCurrency(Number(formData.price) * usdRate)}
              </span>
            </div>
          )}

          <fieldset className="grid grid-cols-2 gap-3">
            <legend className="sr-only">Classificação</legend>
            <div>
              <label
                htmlFor="sub-form-workspace"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Workspace
              </label>
              <select
                id="sub-form-workspace"
                value={formData.workspace}
                onChange={(changeEvent) =>
                  updateField('workspace', changeEvent.target.value)
                }
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
              >
                <option value="Pessoal">Pessoal</option>
                <option value="Trabalho">Trabalho</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="sub-form-category"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Categoria
              </label>
              <select
                id="sub-form-category"
                value={formData.category}
                onChange={(changeEvent) =>
                  updateField('category', changeEvent.target.value)
                }
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
              >
                {CATEGORIES.map((categoryOption) => (
                  <option key={categoryOption.id} value={categoryOption.id}>
                    {categoryOption.label}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>

          <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <legend className="sr-only">Vencimento e pagamento</legend>
            <div>
              <label
                htmlFor="sub-form-duedate"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Próxima Cobrança *
              </label>
              <input
                id="sub-form-duedate"
                type="date"
                required
                value={formData.dueDate}
                onChange={(changeEvent) =>
                  updateField('dueDate', changeEvent.target.value)
                }
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="sub-form-cardmeta"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Forma de Pagamento
              </label>
              <input
                id="sub-form-cardmeta"
                type="text"
                maxLength={50}
                value={formData.cardMeta}
                onChange={(changeEvent) =>
                  updateField('cardMeta', changeEvent.target.value)
                }
                placeholder="ex: Mastercard •• 4242"
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
              />
            </div>
          </fieldset>

          <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] sm:min-h-0 px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-medium text-neutral-400 hover:text-white bg-transparent hover:bg-neutral-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[42px] sm:min-h-0 px-4 py-2 sm:py-1.5 rounded-lg text-xs font-medium text-neutral-950 bg-white hover:bg-neutral-200 active:scale-[0.98] transition-all shadow-sm"
            >
              Salvar Plano
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default SubscriptionModal;

function buildInitialForm(editingSub, defaultWorkspace) {
  if (editingSub) {
    return {
      name: editingSub.name,
      price: String(editingSub.price),
      currency: editingSub.currency || 'BRL',
      cycle: editingSub.cycle,
      category: editingSub.category,
      workspace: editingSub.workspace || 'Pessoal',
      dueDate: editingSub.dueDate,
      cardMeta: editingSub.cardMeta || DEFAULT_PAYMENT_METHOD,
    };
  }

  return {
    name: '',
    price: '',
    currency: 'BRL',
    cycle: 'monthly',
    category: 'Streaming',
    workspace: resolveDefaultWorkspace(defaultWorkspace),
    dueDate: getOffsetDate(15),
    cardMeta: DEFAULT_PAYMENT_METHOD,
  };
}

function resolveDefaultWorkspace(defaultWorkspace) {
  if (defaultWorkspace === 'Trabalho') return 'Trabalho';
  return 'Pessoal';
}

function resolveModalTitle(editingSub) {
  if (editingSub) return 'Editar Assinatura';
  return 'Nova Assinatura';
}

function resolveCurrencyPrefix(currencyCode) {
  if (currencyCode === 'USD') return 'US$';
  return 'R$';
}
