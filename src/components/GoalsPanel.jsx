import React from 'react';
import {
  Plus,
  Target,
  Shield,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { formatCurrency, formatShortDate } from '../domain/formatters';

/**
 * Wave 4 Savings Goals & Emergency Reserve panel linked to Projected Surplus.
 */
export function GoalsPanel({
  goalsSummary,
  projectedSurplus,
  onOpenAddGoal,
  onOpenEditGoal,
  onDeleteGoal,
  onQuickContribute,
}) {
  return (
    <div className="space-y-4">
      <section
        aria-labelledby="goals-summary-heading"
        className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 subtle-ring space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
          <div>
            <h3
              id="goals-summary-heading"
              className="text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <Target className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              Metas &amp; Reserva de Emergência
            </h3>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              Aportes mensais planejados comparados com a sua Sobra Prevista
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenAddGoal}
            className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-white hover:bg-neutral-200 active:scale-[0.98] text-neutral-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-all shadow-sm"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
            Nova Meta
          </button>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
            <dt className="text-[11px] text-neutral-400">Total acumulado</dt>
            <dd className="text-base font-bold font-mono text-emerald-400 tabular-nums mt-0.5">
              {formatCurrency(goalsSummary.totalSaved)}
            </dd>
            <p className="text-[10px] text-neutral-500 font-mono mt-0.5">
              Meta global: {formatCurrency(goalsSummary.totalTarget)} (
              {goalsSummary.overallProgressPercent}%)
            </p>
          </div>

          <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
            <dt className="text-[11px] text-neutral-400">Aportes planejados/mês</dt>
            <dd className="text-base font-bold font-mono text-white tabular-nums mt-0.5">
              {formatCurrency(goalsSummary.totalMonthlyPlanned)}
            </dd>
            <p className="text-[10px] text-neutral-500 font-mono mt-0.5">
              Sobra atual: {formatCurrency(projectedSurplus)}
            </p>
          </div>

          <div className="p-3 rounded-lg bg-neutral-950/70 border border-white/[0.06]">
            <dt className="text-[11px] text-neutral-400">Sobra após metas</dt>
            <dd
              className={`text-base font-bold font-mono tabular-nums mt-0.5 ${resolveSurplusAfterGoalsClass(
                goalsSummary.remainingSurplusAfterGoals
              )}`}
            >
              {formatSignedAmount(goalsSummary.remainingSurplusAfterGoals)}
            </dd>
            <p className="text-[10px] text-neutral-500 mt-0.5">
              {resolveCoverageLabel(goalsSummary.canFundAllGoals)}
            </p>
          </div>
        </dl>
      </section>

      <section
        aria-labelledby="goals-list-heading"
        className="bg-neutral-900/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 subtle-ring space-y-3"
      >
        <h4 id="goals-list-heading" className="text-xs font-semibold text-white">
          Suas Metas ({goalsSummary.count})
        </h4>

        {goalsSummary.items.length === 0 && (
          <div className="py-8 text-center space-y-2 border border-dashed border-white/10 rounded-lg">
            <p className="text-xs font-medium text-neutral-300">
              Nenhuma meta cadastrada ainda
            </p>
            <p className="text-[11px] text-neutral-500 max-w-sm mx-auto">
              Crie sua Reserva de Emergência ou objetivos financeiros para acompanhar quanto da Sobra Prevista vira patrimônio.
            </p>
          </div>
        )}

        {goalsSummary.items.length > 0 && (
          <ul className="space-y-3" role="list">
            {goalsSummary.items.map((goal) => (
              <li
                key={goal.id}
                className="p-3.5 rounded-lg bg-neutral-950/80 border border-white/[0.08] space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <GoalKindIcon kind={goal.kind} />
                      <p className="text-xs font-semibold text-white truncate">
                        {goal.name}
                      </p>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                        {goal.progressPercent}%
                      </span>
                      {goal.isCompleted && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          Concluída
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-neutral-400 mt-0.5 font-mono">
                      {formatCurrency(goal.currentAmount)} de{' '}
                      {formatCurrency(goal.targetAmount)}
                      {formatOptionalEta(goal.monthsToGoal, goal.targetDate)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!goal.isCompleted && goal.monthlyContribution > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onQuickContribute(goal, goal.monthlyContribution)
                        }
                        className="min-h-[32px] px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-medium inline-flex items-center gap-1 transition-colors"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                        Aportar {formatCurrency(goal.monthlyContribution)}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenEditGoal(goal)}
                      aria-label={`Editar meta ${goal.name}`}
                      className="p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal)}
                      aria-label={`Excluir meta ${goal.name}`}
                      className="p-1.5 rounded-md text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="w-full h-1.5 rounded-full bg-neutral-900 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-all"
                    style={{ width: `${goal.progressPercent}%` }}
                  />
                </div>

                {!goal.isCompleted &&
                  goal.monthlyContribution > 0 &&
                  !goal.canAffordContribution && (
                    <p className="text-[10px] text-amber-300 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                      Aporte mensal ({formatCurrency(goal.monthlyContribution)}) excede a Sobra Prevista atual.
                    </p>
                  )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default GoalsPanel;

function GoalKindIcon({ kind }) {
  if (kind === 'reserve') {
    return <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />;
  }
  return <Target className="w-3.5 h-3.5 text-indigo-400 shrink-0" aria-hidden="true" />;
}

function resolveSurplusAfterGoalsClass(amount) {
  if (amount < 0) return 'text-rose-400';
  return 'text-emerald-400';
}

function formatSignedAmount(amount) {
  if (amount < 0) return `-${formatCurrency(Math.abs(amount))}`;
  return formatCurrency(amount);
}

function resolveCoverageLabel(canFundAll) {
  if (canFundAll) return 'Aportes cabem na sobra do mês';
  return 'Aportes acima da sobra prevista';
}

function formatOptionalEta(monthsToGoal, targetDate) {
  const parts = [];
  if (monthsToGoal !== null && monthsToGoal > 0) {
    parts.push(`~${monthsToGoal} mês(es)`);
  }
  if (targetDate) {
    parts.push(`alvo ${formatShortDate(targetDate)}`);
  }
  if (parts.length === 0) return '';
  return ` • ${parts.join(' • ')}`;
}
