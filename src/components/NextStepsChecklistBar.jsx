import React from 'react';
import { ArrowRight, CheckCircle2, Sparkles, X } from 'lucide-react';

/**
 * Discrete, dismissible 3-item progress strip shown on the dashboard
 * after the user's first record until all starter steps are completed.
 */
export function NextStepsChecklistBar({ checklist, onSelectStep, onDismiss }) {
  if (!checklist || checklist.isAllDone) return null;

  const progressPercentage = Math.round(
    (checklist.completedCount / checklist.totalCount) * 100
  );

  return (
    <section
      aria-label="Checklist de primeiros passos"
      className="bg-neutral-900/70 border border-emerald-500/20 rounded-xl p-3.5 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles
            className="w-3.5 h-3.5 text-emerald-400 shrink-0"
            aria-hidden="true"
          />
          <p className="text-xs font-medium text-neutral-200 truncate">
            Primeiros passos • {checklist.completedCount} de{' '}
            {checklist.totalCount} concluídos
          </p>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dispensar checklist de primeiros passos"
          className="w-7 h-7 rounded-md text-neutral-500 hover:text-neutral-200 hover:bg-white/5 inline-flex items-center justify-center shrink-0 transition-colors"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      <div
        className="w-full h-1 bg-neutral-800 rounded-full overflow-hidden"
        aria-hidden="true"
      >
        <div
          className="h-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${progressPercentage}%` }}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {checklist.items.map((item) => {
          if (item.completed) {
            return (
              <div
                key={item.id}
                className="min-h-[36px] px-3 py-1.5 rounded-lg bg-neutral-950/60 border border-white/[0.05] text-[11px] text-neutral-500 flex items-center gap-2"
              >
                <CheckCircle2
                  className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                  aria-hidden="true"
                />
                <span className="line-through truncate">{item.label}</span>
              </div>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectStep(item.id)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 hover:border-emerald-500/40 text-[11px] font-medium text-neutral-200 hover:text-white flex items-center justify-between gap-2 text-left transition-colors"
            >
              <span className="truncate">{item.label}</span>
              <ArrowRight
                className="w-3 h-3 text-emerald-400 shrink-0"
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}
