import React, { useState } from 'react';
import { Gauge, Plus, Trash2, AlertTriangle } from 'lucide-react';
import { LEDGER_CATEGORIES } from '../domain/constants';
import { formatCurrency } from '../domain/formatters';

/**
 * Monthly spending ceilings (envelopes) per category with inline quick-add
 * and color-coded progress bars.
 */
export function CategoryBudgetsCard({
  usage,
  selectedMonth,
  onSaveBudget,
  onDeleteBudget,
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('Alimentação');
  const [limitDraft, setLimitDraft] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const parsed = parseFloat(String(limitDraft).replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) return;

    onSaveBudget(selectedCategory, parsed);
    setLimitDraft('');
    setIsAdding(false);
  };

  return (
    <div className="bg-neutral-900/60 border border-white/[0.06] rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Gauge className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            Teto por Categoria ({selectedMonth})
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5">
            Defina limites mensais e acompanhe o consumo em tempo real.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsAdding((prev) => !prev)}
          className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-neutral-200 text-xs font-medium transition-colors"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Definir Teto
        </button>
      </div>

      {isAdding && (
        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap items-end gap-2 bg-neutral-950/70 border border-white/[0.07] rounded-lg p-3"
        >
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[11px] text-neutral-400 mb-1">
              Categoria
            </label>
            <select
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
              className="w-full bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
            >
              {LEDGER_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
          <div className="w-36">
            <label className="block text-[11px] text-neutral-400 mb-1">
              Limite Mensal (R$)
            </label>
            <input
              type="number"
              step="0.01"
              min="1"
              required
              value={limitDraft}
              onChange={(event) => setLimitDraft(event.target.value)}
              placeholder="800,00"
              className="w-full bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
            />
          </div>
          <button
            type="submit"
            className="min-h-[32px] px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs"
          >
            Salvar
          </button>
        </form>
      )}

      {usage.items.length === 0 && !isAdding && (
        <p className="text-xs text-neutral-500 py-2">
          Nenhum teto definido ainda. Clique em <strong className="text-neutral-300">Definir Teto</strong> para controlar gastos por categoria.
        </p>
      )}

      {usage.items.length > 0 && (
        <div className="space-y-3">
          {usage.items.map((item) => {
            const barWidth = Math.min(100, Math.max(0, item.percent));
            const barColor = resolveBudgetBarColor(item.status);
            const textTone = resolveBudgetTextTone(item.status);

            return (
              <div
                key={item.id}
                className="bg-neutral-950/50 border border-white/[0.05] rounded-lg p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-neutral-200 flex items-center gap-1.5">
                    {item.status === 'exceeded' && (
                      <AlertTriangle
                        className="w-3.5 h-3.5 text-rose-400 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {item.category}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className={`font-mono tabular-nums ${textTone}`}>
                      {formatCurrency(item.spent)} / {formatCurrency(item.monthlyLimit)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteBudget(item.id)}
                      aria-label={`Remover teto de ${item.category}`}
                      className="p-1 rounded text-neutral-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${barColor}`}
                    style={{ width: `${barWidth}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-neutral-500">
                  <span>{resolveRemainingText(item.remaining)}</span>
                  <span className="font-mono">{item.percent.toFixed(0)}%</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function resolveBudgetBarColor(status) {
  if (status === 'exceeded') return 'bg-rose-500';
  if (status === 'warning') return 'bg-amber-400';
  return 'bg-emerald-500';
}

function resolveBudgetTextTone(status) {
  if (status === 'exceeded') return 'text-rose-400 font-semibold';
  if (status === 'warning') return 'text-amber-400 font-semibold';
  return 'text-neutral-200';
}

function resolveRemainingText(remaining) {
  if (remaining < 0) {
    return `Excedido em ${formatCurrency(Math.abs(remaining))}`;
  }
  return `Restam ${formatCurrency(remaining)}`;
}
