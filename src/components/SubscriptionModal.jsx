import React, { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { CATEGORIES, CURRENCIES } from '../domain/constants';
import { formatCurrency, formatRateBR } from '../domain/formatters';
import { getOffsetDate } from '../domain/subscriptions';

const buildInitialForm = (editingSub, defaultWorkspace) => {
  if (editingSub) {
    return {
      name: editingSub.name,
      price: String(editingSub.price),
      currency: editingSub.currency || 'BRL',
      cycle: editingSub.cycle,
      category: editingSub.category,
      workspace: editingSub.workspace || 'Pessoal',
      dueDate: editingSub.dueDate,
      cardMeta: editingSub.cardMeta || 'Mastercard •• 4242',
    };
  }
  return {
    name: '',
    price: '',
    currency: 'BRL',
    cycle: 'monthly',
    category: 'Streaming',
    workspace: defaultWorkspace === 'Trabalho' ? 'Trabalho' : 'Pessoal',
    dueDate: getOffsetDate(15),
    cardMeta: 'Mastercard •• 4242',
  };
};

/**
 * Modal (desktop) / Bottom Sheet (mobile) para criação e edição de assinaturas.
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
    if (!isOpen) return;
    setFormData(buildInitialForm(editingSub, defaultWorkspace));
    if (!editingSub) {
      setTimeout(() => nameInputRef.current?.focus(), 80);
    }
  }, [isOpen, editingSub, defaultWorkspace]);

  if (!isOpen) return null;

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const price = parseFloat(String(formData.price).replace(',', '.'));
    if (!formData.name.trim() || isNaN(price) || price <= 0 || !formData.dueDate) {
      return;
    }

    onSave(
      {
        ...formData,
        name: formData.name.trim(),
        price,
        cardMeta: formData.cardMeta.trim() || 'Mastercard •• 4242',
      },
      editingSub?.id || null
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-md rounded-t-2xl sm:rounded-xl shadow-2xl p-5 overflow-hidden transform transition-all max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 sm:hidden" />
              <h3 className="text-sm font-semibold text-white tracking-tight">
                {editingSub ? 'Editar Assinatura' : 'Nova Assinatura'}
              </h3>
            </div>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Cadastre o serviço, moeda, workspace e ciclo de cobrança
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-1 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-3.5 mt-4">
          <div>
            <label className="block text-[11px] font-medium text-neutral-300 mb-1">
              Nome do Serviço
            </label>
            <input
              ref={nameInputRef}
              type="text"
              required
              value={formData.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="ex: Spotify, GitHub Copilot, Figma..."
              className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
            />
          </div>

          <div className="grid grid-cols-12 gap-2.5">
            <div className="col-span-5">
              <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                Valor
              </label>
              <div className="relative">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-neutral-500 font-mono">
                  {formData.currency === 'USD' ? 'US$' : 'R$'}
                </span>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  value={formData.price}
                  onChange={(e) => updateField('price', e.target.value)}
                  placeholder="34,90"
                  className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 pl-9 pr-2.5 text-xs text-white font-mono placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
                />
              </div>
            </div>

            <div className="col-span-3">
              <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                Moeda
              </label>
              <select
                value={formData.currency}
                onChange={(e) => updateField('currency', e.target.value)}
                className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-2 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-4">
              <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                Frequência
              </label>
              <select
                value={formData.cycle}
                onChange={(e) => updateField('cycle', e.target.value)}
                className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-2.5 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
              >
                <option value="monthly">Mensal</option>
                <option value="annual">Anual</option>
              </select>
            </div>
          </div>

          {formData.currency === 'USD' && Number(formData.price) > 0 && (
            <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-between text-[11px]">
              <span className="text-emerald-300">
                Conversão estimada (R$ {formatRateBR(usdRate)})
              </span>
              <span className="font-mono font-semibold text-white">
                {formatCurrency(Number(formData.price) * usdRate)}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                Workspace
              </label>
              <select
                value={formData.workspace}
                onChange={(e) => updateField('workspace', e.target.value)}
                className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
              >
                <option value="Pessoal">Pessoal</option>
                <option value="Trabalho">Trabalho</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                Categoria
              </label>
              <select
                value={formData.category}
                onChange={(e) => updateField('category', e.target.value)}
                className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                Próxima Cobrança
              </label>
              <input
                type="date"
                required
                value={formData.dueDate}
                onChange={(e) => updateField('dueDate', e.target.value)}
                className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-neutral-300 mb-1">
                Forma de Pagamento
              </label>
              <input
                type="text"
                value={formData.cardMeta}
                onChange={(e) => updateField('cardMeta', e.target.value)}
                placeholder="ex: Mastercard •• 4242"
                className="w-full bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-white/[0.08] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-medium text-neutral-400 hover:text-white bg-transparent hover:bg-neutral-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 sm:py-1.5 rounded-lg text-xs font-medium text-neutral-950 bg-white hover:bg-neutral-200 active:scale-[0.98] transition-all shadow-sm"
            >
              Salvar Plano
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
