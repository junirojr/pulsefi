import React, { useState, useEffect, useRef, useMemo } from 'react';
import { X, Plus, Sparkles, Check } from 'lucide-react';
import {
  CATEGORIES,
  CURRENCIES,
  CUSTOM_CATEGORY_COLORS,
  DEFAULT_PAYMENT_METHOD,
  SUBSCRIPTION_STATUSES,
} from '../domain/constants';
import { formatCurrency, formatRateBR } from '../domain/formatters';
import { getOffsetDate } from '../domain/subscriptions';
import { searchServiceCatalog } from '../domain/serviceCatalog';

/**
 * Accessible dialog / mobile bottom sheet for creating or editing a subscription.
 * Includes popular-service autocomplete pre-filling and inline custom category creation.
 */
export function SubscriptionModal({
  isOpen,
  editingSub,
  initialPreset = null,
  defaultWorkspace,
  usdRate,
  categories = CATEGORIES,
  onAddCategory,
  onClose,
  onSave,
}) {
  const [formData, setFormData] = useState(() =>
    buildInitialForm(editingSub, initialPreset, defaultWorkspace)
  );
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);
  const [didAutoFill, setDidAutoFill] = useState(Boolean(initialPreset));
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState(CUSTOM_CATEGORY_COLORS[0]);

  const nameInputRef = useRef(null);
  const autocompleteBoxRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;

    setFormData(buildInitialForm(editingSub, initialPreset, defaultWorkspace));
    setDidAutoFill(Boolean(initialPreset));
    setIsSuggestionsOpen(false);
    setIsCreatingCategory(false);
    setNewCategoryName('');

    if (!editingSub) {
      setTimeout(() => nameInputRef.current?.focus(), 80);
    }

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, editingSub, initialPreset, defaultWorkspace, onClose]);

  useEffect(() => {
    if (!isSuggestionsOpen) return undefined;

    const handlePointerDown = (pointerEvent) => {
      const clickedInside = autocompleteBoxRef.current?.contains(
        pointerEvent.target
      );
      if (!clickedInside) setIsSuggestionsOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isSuggestionsOpen]);

  const catalogMatches = useMemo(
    () => searchServiceCatalog(formData.name, 6),
    [formData.name]
  );

  if (!isOpen) return null;

  const updateField = (fieldName, fieldValue) => {
    setFormData((previous) => ({ ...previous, [fieldName]: fieldValue }));
  };

  const handleNameChange = (nextName) => {
    updateField('name', nextName);
    setDidAutoFill(false);
    setIsSuggestionsOpen(Boolean(nextName.trim()));
  };

  const handleSelectCatalogService = (service) => {
    setFormData((previous) => ({
      ...previous,
      name: service.name,
      price: String(service.price),
      currency: service.currency,
      cycle: service.cycle,
      category: service.category,
      manageUrl: service.manageUrl || previous.manageUrl,
    }));
    setDidAutoFill(true);
    setIsSuggestionsOpen(false);
  };

  const handleCreateCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed || !onAddCategory) return;

    const created = onAddCategory(trimmed, newCategoryColor);
    if (created) {
      updateField('category', created.id);
    }
    setNewCategoryName('');
    setIsCreatingCategory(false);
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
  const showSuggestionsDropdown =
    isSuggestionsOpen && catalogMatches.length > 0;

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
              Digite o nome do serviço para preencher automaticamente ou cadastre manualmente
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
          <div ref={autocompleteBoxRef} className="relative">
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
              autoComplete="off"
              role="combobox"
              aria-expanded={showSuggestionsDropdown}
              aria-controls="service-autocomplete-list"
              aria-autocomplete="list"
              value={formData.name}
              onFocus={() => {
                if (formData.name.trim()) setIsSuggestionsOpen(true);
              }}
              onChange={(changeEvent) => handleNameChange(changeEvent.target.value)}
              placeholder="ex: Netflix, Spotify, ChatGPT, SmartFit..."
              className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
            />

            {showSuggestionsDropdown && (
              <ul
                id="service-autocomplete-list"
                role="listbox"
                aria-label="Sugestões de serviços populares"
                className="absolute left-0 right-0 mt-1 bg-neutral-950 border border-white/15 rounded-lg shadow-2xl py-1 z-30 max-h-52 overflow-y-auto"
              >
                {catalogMatches.map((service) => (
                  <li key={service.name} role="option" aria-selected={false}>
                    <button
                      type="button"
                      onClick={() => handleSelectCatalogService(service)}
                      className="w-full px-3 py-2 text-left hover:bg-white/[0.06] flex items-center justify-between gap-2 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white truncate">
                          {service.name}
                        </p>
                        <p className="text-[10px] text-neutral-500">
                          {service.category}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono text-emerald-400 shrink-0">
                        {formatCurrency(service.price, service.currency)}
                        {resolveCycleSuffix(service.cycle)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {didAutoFill && (
              <p className="mt-1.5 text-[10px] text-emerald-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  Dados sugeridos preenchidos — ajuste valor ou ciclo se seu plano for diferente.
                </span>
              </p>
            )}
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
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="sub-form-category"
                  className="block text-[11px] font-medium text-neutral-300"
                >
                  Categoria
                </label>
                {onAddCategory && (
                  <button
                    type="button"
                    onClick={() => setIsCreatingCategory((previous) => !previous)}
                    className="text-[10px] font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-0.5 transition-colors"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    Nova
                  </button>
                )}
              </div>
              <select
                id="sub-form-category"
                value={formData.category}
                onChange={(changeEvent) =>
                  updateField('category', changeEvent.target.value)
                }
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
              >
                {categories.map((categoryOption) => (
                  <option key={categoryOption.id} value={categoryOption.id}>
                    {categoryOption.label}
                  </option>
                ))}
              </select>
            </div>
          </fieldset>

          {isCreatingCategory && (
            <div className="p-3 rounded-lg bg-neutral-950 border border-emerald-500/25 space-y-2.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="new-category-name-input"
                  className="text-[11px] font-medium text-emerald-300"
                >
                  Criar nova categoria
                </label>
                <button
                  type="button"
                  onClick={() => setIsCreatingCategory(false)}
                  className="text-[10px] text-neutral-500 hover:text-neutral-300"
                >
                  Cancelar
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  id="new-category-name-input"
                  type="text"
                  maxLength={32}
                  value={newCategoryName}
                  onChange={(changeEvent) => setNewCategoryName(changeEvent.target.value)}
                  onKeyDown={(keyEvent) => {
                    if (keyEvent.key === 'Enter') {
                      keyEvent.preventDefault();
                      handleCreateCategory();
                    }
                  }}
                  placeholder="Ex: Jogos, Casa, Pet, Seguros..."
                  className="flex-1 bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-emerald-400/50"
                />
                <button
                  type="button"
                  onClick={handleCreateCategory}
                  disabled={!newCategoryName.trim()}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-neutral-950 font-semibold text-xs inline-flex items-center gap-1 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Criar
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-neutral-500 mr-1">Cor:</span>
                {CUSTOM_CATEGORY_COLORS.slice(0, 6).map((colorHex) => {
                  const isSelected = newCategoryColor === colorHex;
                  const ringClass = resolveColorSwatchRing(isSelected);
                  return (
                    <button
                      key={colorHex}
                      type="button"
                      aria-label={`Selecionar cor ${colorHex}`}
                      aria-pressed={isSelected}
                      onClick={() => setNewCategoryColor(colorHex)}
                      className={`w-5 h-5 rounded-full transition-transform ${ringClass}`}
                      style={{ backgroundColor: colorHex }}
                    />
                  );
                })}
              </div>
            </div>
          )}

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
                placeholder="ex: Nubank, Mastercard •• 4242, Pix"
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
              />
            </div>
          </fieldset>

          <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <legend className="sr-only">Status e link de cancelamento</legend>
            <div>
              <label
                htmlFor="sub-form-status"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Status
              </label>
              <select
                id="sub-form-status"
                value={formData.status}
                onChange={(changeEvent) =>
                  updateField('status', changeEvent.target.value)
                }
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white focus:outline-none focus:border-white/40 transition-colors"
              >
                {SUBSCRIPTION_STATUSES.map((statusOption) => (
                  <option key={statusOption.id} value={statusOption.id}>
                    {statusOption.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="sub-form-manageurl"
                className="block text-[11px] font-medium text-neutral-300 mb-1"
              >
                Link de Cancelamento / Conta
              </label>
              <input
                id="sub-form-manageurl"
                type="url"
                maxLength={300}
                value={formData.manageUrl}
                onChange={(changeEvent) =>
                  updateField('manageUrl', changeEvent.target.value)
                }
                placeholder="https://..."
                className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
              />
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="sub-form-notes"
              className="block text-[11px] font-medium text-neutral-300 mb-1"
            >
              Notas (opcional)
            </label>
            <input
              id="sub-form-notes"
              type="text"
              maxLength={240}
              value={formData.notes}
              onChange={(changeEvent) =>
                updateField('notes', changeEvent.target.value)
              }
              placeholder="ex: Plano anual com desconto, dividir com irmão..."
              className="w-full min-h-[42px] sm:min-h-0 bg-neutral-950 border border-white/[0.1] rounded-lg py-2 px-3 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40 transition-colors"
            />
          </div>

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

function buildInitialForm(editingSub, initialPreset, defaultWorkspace) {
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
      status: editingSub.status || 'active',
      manageUrl: editingSub.manageUrl || '',
      notes: editingSub.notes || '',
    };
  }

  if (initialPreset) {
    return {
      name: initialPreset.name,
      price: String(initialPreset.price),
      currency: initialPreset.currency || 'BRL',
      cycle: initialPreset.cycle || 'monthly',
      category: initialPreset.category || 'Streaming',
      workspace: resolveDefaultWorkspace(defaultWorkspace),
      dueDate: getOffsetDate(15),
      cardMeta: DEFAULT_PAYMENT_METHOD,
      status: 'active',
      manageUrl: initialPreset.manageUrl || '',
      notes: '',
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
    status: 'active',
    manageUrl: '',
    notes: '',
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

function resolveCycleSuffix(cycle) {
  if (cycle === 'annual') return '/ano';
  return '/mês';
}

function resolveColorSwatchRing(isSelected) {
  if (isSelected) return 'ring-2 ring-white scale-110';
  return 'opacity-75 hover:opacity-100';
}
