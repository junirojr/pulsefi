import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Plus,
  Edit3,
  Trash2,
  Sparkles,
  Tag,
  CheckCircle2,
} from 'lucide-react';
import {
  MATCH_TYPES,
  findRuleRecategorizations,
} from '../domain/categorizationRules';
import { CATEGORIES } from '../domain/constants';

const DEFAULT_FORM = {
  pattern: '',
  matchType: 'contains',
  category: '',
  priority: '100',
  isActive: true,
};

/**
 * Accessible Wave 5 modal to manage automatic categorization rules
 * and apply them in batch to uncategorized ("Outros") ledger transactions.
 */
export function CategorizationRulesModal({
  isOpen,
  rules = [],
  transactions = [],
  customCategories = [],
  onSaveRule,
  onToggleRuleActive,
  onDeleteRule,
  onApplyRulesToLedger,
  onClose,
}) {
  const [editingRuleId, setEditingRuleId] = useState(null);
  const [formState, setFormState] = useState(DEFAULT_FORM);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;

    setEditingRuleId(null);
    setFormState(DEFAULT_FORM);
    setErrorMessage('');

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const categorySuggestions = useMemo(() => {
    const unique = new Set([
      ...CATEGORIES.map((c) => c.id),
      'Mercado',
      'Transporte',
      'Alimentação',
      'Moradia',
      'Investimentos',
      'Renda',
      'Saúde',
      'Lazer',
    ]);
    for (const custom of customCategories) {
      if (custom?.label) unique.add(custom.label);
    }
    for (const rule of rules) {
      if (rule?.category) unique.add(rule.category);
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [customCategories, rules]);

  const pendingUpdates = useMemo(
    () => findRuleRecategorizations(transactions, rules),
    [transactions, rules]
  );

  if (!isOpen) return null;

  const handleEditClick = (rule) => {
    setEditingRuleId(rule.id);
    setFormState({
      pattern: rule.pattern,
      matchType: rule.matchType,
      category: rule.category,
      priority: String(rule.priority ?? 100),
      isActive: Boolean(rule.isActive),
    });
    setErrorMessage('');
  };

  const handleCancelEdit = () => {
    setEditingRuleId(null);
    setFormState(DEFAULT_FORM);
    setErrorMessage('');
  };

  const handleSubmit = (submitEvent) => {
    submitEvent.preventDefault();
    const pattern = String(formState.pattern || '').trim();
    const category = String(formState.category || '').trim();
    if (!pattern) {
      setErrorMessage('Informe o texto que será buscado na descrição.');
      return;
    }
    if (!category) {
      setErrorMessage('Informe a categoria que será aplicada.');
      return;
    }

    onSaveRule(
      {
        pattern,
        matchType: formState.matchType,
        category,
        priority: Number(formState.priority) || 100,
        isActive: formState.isActive,
      },
      editingRuleId
    );
    setEditingRuleId(null);
    setFormState(DEFAULT_FORM);
    setErrorMessage('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="categorization-rules-title"
      onClick={(clickEvent) => {
        if (clickEvent.target === clickEvent.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-neutral-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
              <Tag className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="categorization-rules-title"
                className="text-sm font-semibold text-white"
              >
                Regras de Categorização Automática
              </h2>
              <p className="text-[11px] text-neutral-400">
                Aplicadas ao importar planilhas e em lote no Extrato
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de regras"
            className="min-h-[36px] min-w-[36px] rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Batch Apply Banner */}
          {pendingUpdates.length > 0 && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-emerald-200">
                <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                <span>
                  {pendingUpdates.length} lançamento(s) em &quot;Outros&quot; combinam com suas regras.
                </span>
              </div>
              <button
                type="button"
                onClick={() => onApplyRulesToLedger(pendingUpdates)}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                Aplicar agora
              </button>
            </div>
          )}

          {/* Create / Edit Rule Form */}
          <form
            onSubmit={handleSubmit}
            className="p-4 rounded-xl bg-neutral-950/70 border border-white/[0.06] space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label
                  htmlFor="rule-pattern-input"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Descrição
                </label>
                <input
                  id="rule-pattern-input"
                  type="text"
                  maxLength={120}
                  value={formState.pattern}
                  onChange={(e) => {
                    setFormState((prev) => ({ ...prev, pattern: e.target.value }));
                    setErrorMessage('');
                  }}
                  placeholder="Ex: UBER, IFOOD, PIX"
                  className="w-full min-h-[36px] bg-neutral-900 border border-white/10 rounded-lg px-3 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500/60"
                />
              </div>

              <div className="sm:col-span-3">
                <label
                  htmlFor="rule-match-type-select"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Condição
                </label>
                <select
                  id="rule-match-type-select"
                  value={formState.matchType}
                  onChange={(e) => {
                    setFormState((prev) => ({
                      ...prev,
                      matchType: e.target.value,
                    }));
                    setErrorMessage('');
                  }}
                  className="w-full h-[36px] bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs leading-normal text-white focus:outline-none focus:border-emerald-500/60"
                >
                  {MATCH_TYPES.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-4">
                <label
                  htmlFor="rule-category-input"
                  className="block text-[11px] font-medium text-neutral-300 mb-1"
                >
                  Categoria
                </label>
                <input
                  id="rule-category-input"
                  type="text"
                  list="rule-category-suggestions"
                  maxLength={80}
                  value={formState.category}
                  onChange={(e) => {
                    setFormState((prev) => ({
                      ...prev,
                      category: e.target.value,
                    }));
                    setErrorMessage('');
                  }}
                  placeholder="Ex: Transporte"
                  className="w-full min-h-[36px] bg-neutral-900 border border-white/10 rounded-lg px-3 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500/60"
                />
                <datalist id="rule-category-suggestions">
                  {categorySuggestions.map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
              <div className="flex items-center gap-3">
                <div>
                  <label
                    htmlFor="rule-priority-input"
                    className="block text-[11px] font-medium text-neutral-400 mb-1"
                  >
                    Prioridade (menor executa antes)
                  </label>
                  <input
                    id="rule-priority-input"
                    type="number"
                    min={1}
                    max={10000}
                    value={formState.priority}
                    onChange={(e) => {
                      setFormState((prev) => ({
                        ...prev,
                        priority: e.target.value,
                      }));
                      setErrorMessage('');
                    }}
                    className="w-24 min-h-[34px] bg-neutral-900 border border-white/10 rounded-lg px-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500/60"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                {editingRuleId && (
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/10 text-xs text-neutral-300 transition-colors"
                  >
                    Cancelar edição
                  </button>
                )}
                <button
                  type="submit"
                  className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-neutral-200 text-neutral-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                  {resolveSubmitButtonLabel(editingRuleId)}
                </button>
              </div>
            </div>

            {errorMessage && (
              <p className="text-[11px] text-rose-400 pt-1">{errorMessage}</p>
            )}
          </form>

          {/* Existing Rules List */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-neutral-300">
              Regras cadastradas ({rules.length})
            </h3>

            {rules.length === 0 && (
              <p className="text-xs text-neutral-500 py-4 text-center border border-dashed border-white/[0.08] rounded-xl">
                Nenhuma regra criada ainda. Adicione uma regra acima para categorizar lançamentos automaticamente.
              </p>
            )}

            {rules.length > 0 && (
              <ul className="space-y-2" role="list">
                {rules.map((rule) => (
                  <li
                    key={rule.id}
                    className="p-3 rounded-xl bg-neutral-950/70 border border-white/[0.06] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-300">
                          #{rule.priority}
                        </span>
                        <span className="text-[11px] text-neutral-400">
                          {resolveMatchTypeLabel(rule.matchType)}
                        </span>
                        <span className="text-xs font-semibold text-white truncate">
                          &quot;{rule.pattern}&quot;
                        </span>
                        <span className="text-[11px] text-neutral-500">→</span>
                        <span className="text-xs font-medium text-emerald-400">
                          {rule.category}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleRuleActive(rule.id)}
                        className={resolveActiveToggleClass(rule.isActive)}
                      >
                        {resolveActiveToggleLabel(rule.isActive)}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEditClick(rule)}
                        aria-label={`Editar regra ${rule.pattern}`}
                        className="min-h-[32px] min-w-[32px] rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRule(rule.id)}
                        aria-label={`Excluir regra ${rule.pattern}`}
                        className="min-h-[32px] min-w-[32px] rounded-lg text-neutral-400 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function resolveSubmitButtonLabel(editingRuleId) {
  if (editingRuleId) return 'Salvar regra';
  return 'Adicionar regra';
}

function resolveMatchTypeLabel(matchType) {
  if (matchType === 'starts_with') return 'Começa com';
  if (matchType === 'exact') return 'Igual a';
  return 'Contém';
}

function resolveActiveToggleLabel(isActive) {
  if (isActive) return 'Ativa';
  return 'Inativa';
}

function resolveActiveToggleClass(isActive) {
  if (isActive) {
    return 'min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/25 hover:bg-emerald-500/25 transition-colors';
  }
  return 'min-h-[30px] px-2.5 rounded-lg text-[11px] font-medium bg-neutral-900 text-neutral-400 border border-white/10 hover:text-white transition-colors';
}

export default CategorizationRulesModal;
