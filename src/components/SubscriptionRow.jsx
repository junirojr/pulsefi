import React from 'react';
import { CheckCircle2, Edit3, Trash2, ExternalLink } from 'lucide-react';
import { CATEGORY_META } from '../domain/constants';
import { formatCurrency, formatShortDate } from '../domain/formatters';
import { getDaysUntil, getMonthlyEquivalentBRL } from '../domain/subscriptions';
import { CategoryIcon } from './CategoryIcon';

/**
 * Semantic list item (`<li>` + `<article>`) representing one subscription.
 */
export function SubscriptionRow({
  subscription,
  usdRate,
  categoryMetaMap = CATEGORY_META,
  onMarkAsPaid,
  onEdit,
  onDelete,
}) {
  const daysUntil = getDaysUntil(subscription.dueDate);
  const categoryMeta =
    categoryMetaMap[subscription.category] ||
    CATEGORY_META[subscription.category] ||
    CATEGORY_META['Outros'];
  const monthlyBrlEquivalent = getMonthlyEquivalentBRL(subscription, usdRate);
  const showMonthlyEquivalent =
    subscription.currency === 'USD' || subscription.cycle === 'annual';

  const borderClass = resolveRowBorderClass(daysUntil, subscription.status);
  const rowOpacityClass = resolveRowOpacityClass(subscription.status);
  const cycleBadgeLabel = resolveCycleBadgeLabel(subscription.cycle);
  const cycleUnitSuffix = resolveCycleUnitSuffix(subscription.cycle);
  const workspaceBadgeClass = resolveWorkspaceBadgeClass(subscription.workspace);
  const priceDeltaPercent = computeSubscriptionPriceDelta(subscription);
  const mobileSubtext = resolveMobilePriceSubtext(
    showMonthlyEquivalent,
    monthlyBrlEquivalent
  );

  return (
    <li>
      <article
        aria-label={subscription.name}
        className={`group bg-neutral-900/60 hover:bg-neutral-900 border rounded-xl px-4 py-3.5 transition-all duration-150 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${borderClass} ${rowOpacityClass}`}
      >
        {/* Identity, Workspace & Category */}
        <div className="flex items-start sm:items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg bg-neutral-800/80 border border-white/5 flex items-center justify-center flex-shrink-0"
              style={{ color: categoryMeta.color }}
            >
              <CategoryIcon
                category={subscription.category}
                categoryMetaMap={categoryMetaMap}
                className="w-4 h-4"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-xs font-semibold text-white tracking-tight truncate">
                  {subscription.name}
                </h3>
                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-white/[0.06] text-neutral-300 uppercase">
                  {cycleBadgeLabel}
                </span>
                <span
                  className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${workspaceBadgeClass}`}
                >
                  {subscription.workspace}
                </span>
                <SubscriptionStatusPill
                  status={subscription.status}
                  daysUntil={daysUntil}
                />
                {priceDeltaPercent !== null && (
                  <span
                    title="Variação de preço desde o cadastro inicial"
                    className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${resolvePriceDeltaBadgeClass(
                      priceDeltaPercent
                    )}`}
                  >
                    {formatSignedDelta(priceDeltaPercent)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-neutral-500">
                <span className="truncate">{subscription.category}</span>
                <span aria-hidden="true">•</span>
                <span className="text-neutral-400 truncate">
                  {subscription.cardMeta || 'Renovação automática'}
                </span>
              </div>
              {subscription.notes && (
                <p className="text-[10px] text-neutral-400 mt-1 truncate">
                  {subscription.notes}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end shrink-0 sm:hidden">
            <div className="text-xs font-semibold font-mono text-white tabular-nums">
              {formatCurrency(subscription.price, subscription.currency)}
            </div>
            <span className="text-[10px] text-neutral-400 font-mono">
              {mobileSubtext}
            </span>
          </div>
        </div>

        {/* Value, Due Date & Actions */}
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-between sm:justify-end gap-2 sm:gap-3.5 pt-2 sm:pt-0 border-t border-white/[0.05] sm:border-t-0">
          <div className="hidden sm:block text-right">
            <div className="text-xs font-semibold font-mono text-white tabular-nums">
              {formatCurrency(subscription.price, subscription.currency)}
              <span className="text-[10px] font-normal text-neutral-400 font-sans">
                /{cycleUnitSuffix}
              </span>
            </div>
            {showMonthlyEquivalent && (
              <div className="mt-0.5">
                <span className="text-[10px] font-mono text-neutral-500">
                  ≈ {formatCurrency(monthlyBrlEquivalent)}/mês
                </span>
              </div>
            )}
          </div>

          <div className="sm:w-28 sm:text-right">
            <DueStatusBadge dueDate={subscription.dueDate} daysUntil={daysUntil} />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-1">
            {subscription.manageUrl && (
              <a
                href={subscription.manageUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Gerenciar ou cancelar ${subscription.name}`}
                title="Abrir página de gerenciamento / cancelamento"
                className="min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 p-1.5 rounded-md bg-neutral-800/70 sm:bg-transparent text-neutral-400 hover:text-emerald-400 hover:bg-neutral-800 transition-colors flex items-center justify-center"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
            <button
              type="button"
              onClick={() => onMarkAsPaid(subscription)}
              aria-label={`Marcar ${subscription.name} como paga`}
              title="Marcar como paga (avança 1 ciclo)"
              className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 sm:p-1.5 rounded-md bg-emerald-500/10 sm:bg-transparent text-emerald-400 sm:text-neutral-400 hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors flex items-center gap-1 text-[11px]"
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="sm:hidden">Pagar</span>
            </button>
            <button
              type="button"
              onClick={() => onEdit(subscription)}
              aria-label={`Editar ${subscription.name}`}
              title="Editar"
              className="min-h-[38px] sm:min-h-0 px-2.5 py-1.5 sm:p-1.5 rounded-md bg-neutral-800/70 sm:bg-transparent text-neutral-300 sm:text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors flex items-center gap-1 text-[11px]"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="sm:hidden">Editar</span>
            </button>
            <button
              type="button"
              onClick={() => onDelete(subscription)}
              aria-label={`Excluir ${subscription.name}`}
              title="Excluir"
              className="min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 p-1.5 rounded-md bg-neutral-800/70 sm:bg-transparent text-neutral-400 hover:text-rose-400 hover:bg-neutral-800 transition-colors flex items-center justify-center"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    </li>
  );
}

function DueStatusBadge({ dueDate, daysUntil }) {
  if (daysUntil < 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20 text-[11px] font-medium text-rose-400 whitespace-nowrap shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
        Vencida há {Math.abs(daysUntil)}d
      </span>
    );
  }

  if (daysUntil <= 7) {
    const upcomingLabel = resolveUpcomingDueBadgeLabel(daysUntil);
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/25 text-[11px] font-medium text-amber-400 whitespace-nowrap shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
        {upcomingLabel}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.04] text-[11px] text-neutral-400 whitespace-nowrap shrink-0">
      <span className="w-1.5 h-1.5 rounded-full bg-neutral-500 shrink-0" />
      {formatShortDate(dueDate)}
    </span>
  );
}

function resolveUpcomingDueBadgeLabel(daysUntil) {
  if (daysUntil === 0) return 'Vence hoje';
  return `Vence em ${daysUntil}d`;
}

function SubscriptionStatusPill({ status, daysUntil }) {
  if (status === 'trial') {
    const countdown = resolveTrialCountdown(daysUntil);
    return (
      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
        {countdown}
      </span>
    );
  }
  if (status === 'canceling') {
    return (
      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
        Cancelar
      </span>
    );
  }
  if (status === 'paused') {
    return (
      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-neutral-800 text-neutral-400 border border-white/10">
        Pausada
      </span>
    );
  }
  return null;
}

function resolveTrialCountdown(daysUntil) {
  if (daysUntil < 0) return 'Trial encerrado';
  if (daysUntil === 0) return 'Trial acaba hoje';
  return `Trial • ${daysUntil}d`;
}

function computeSubscriptionPriceDelta(subscription) {
  if (!Array.isArray(subscription.priceHistory) || subscription.priceHistory.length === 0) {
    return null;
  }
  const initialPrice = Number(subscription.priceHistory[0].price);
  if (!Number.isFinite(initialPrice) || initialPrice <= 0) return null;
  const deltaPercent = Math.round(
    ((subscription.price - initialPrice) / initialPrice) * 100
  );
  if (deltaPercent === 0) return null;
  return deltaPercent;
}

function resolvePriceDeltaBadgeClass(deltaPercent) {
  if (deltaPercent > 0) {
    return 'bg-rose-500/10 text-rose-300 border-rose-500/20';
  }
  return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20';
}

function formatSignedDelta(deltaPercent) {
  if (deltaPercent > 0) return `+${deltaPercent}%`;
  return `${deltaPercent}%`;
}

function resolveRowOpacityClass(status) {
  if (status === 'paused') return 'opacity-65';
  return '';
}

function resolveRowBorderClass(daysUntil, status) {
  if (status === 'paused') {
    return 'border-white/[0.05] hover:border-white/[0.1]';
  }
  if (status === 'trial') {
    return 'border-amber-500/40 hover:border-amber-400/60';
  }
  if (daysUntil >= 0 && daysUntil <= 7) {
    return 'border-amber-500/30 hover:border-amber-500/50';
  }
  if (daysUntil < 0) {
    return 'border-rose-500/30 hover:border-rose-500/50';
  }
  return 'border-white/[0.06] hover:border-white/[0.12]';
}

function resolveCycleBadgeLabel(cycle) {
  if (cycle === 'annual') return 'Anual';
  return 'Mensal';
}

function resolveCycleUnitSuffix(cycle) {
  if (cycle === 'annual') return 'ano';
  return 'mês';
}

function resolveWorkspaceBadgeClass(workspace) {
  if (workspace === 'Trabalho') {
    return 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20';
  }
  return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20';
}

function resolveMobilePriceSubtext(showMonthlyEquivalent, monthlyBrlEquivalent) {
  if (showMonthlyEquivalent) {
    return `≈ ${formatCurrency(monthlyBrlEquivalent)}/mês`;
  }
  return '/mês';
}
