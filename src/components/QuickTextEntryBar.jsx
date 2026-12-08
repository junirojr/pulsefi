import React, { useState, useMemo } from 'react';
import { Sparkles, Send } from 'lucide-react';
import { parseQuickExpenseText } from '../domain/quickExpenseParser';
import { formatCurrency } from '../domain/formatters';

/**
 * Natural-language quick entry bar (e.g. "Uber 34,90 hoje" or "Salário +3000").
 * Parses amount, type, date, and category live and submits on Enter.
 */
export function QuickTextEntryBar({ onSubmitTransaction }) {
  const [text, setText] = useState('');

  const preview = useMemo(() => parseQuickExpenseText(text), [text]);

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!preview) return;
    onSubmitTransaction(preview);
    setText('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-3 space-y-2"
    >
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
        <input
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder='Lançamento rápido: "Uber 34,90 hoje", "Mercado 185,50 ontem", "Freela +800"'
          aria-label="Lançamento rápido por texto natural"
          className="flex-1 bg-transparent text-xs text-white placeholder-neutral-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!preview}
          className="min-h-[32px] px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-neutral-950 font-semibold text-xs inline-flex items-center gap-1 shrink-0 transition-colors"
        >
          <Send className="w-3 h-3" aria-hidden="true" />
          Lançar
        </button>
      </div>

      {preview && (
        <div className="flex flex-wrap items-center gap-2 pl-6 text-[11px] text-neutral-400">
          <span className={resolvePreviewTypeTone(preview.type)}>
            {resolvePreviewTypeLabel(preview.type)} {formatCurrency(preview.amount)}
          </span>
          <span>• {preview.description}</span>
          <span>• {preview.category}</span>
          <span>• {preview.occurredDate}</span>
        </div>
      )}
    </form>
  );
}

function resolvePreviewTypeTone(type) {
  if (type === 'income') return 'font-mono font-semibold text-emerald-400';
  return 'font-mono font-semibold text-rose-400';
}

function resolvePreviewTypeLabel(type) {
  if (type === 'income') return 'Entrada';
  return 'Saída';
}
