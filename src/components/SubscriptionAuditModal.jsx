import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Sparkles,
  CheckCircle2,
  PauseCircle,
  AlertOctagon,
  ExternalLink,
  RotateCcw,
} from 'lucide-react';
import { getMonthlyEquivalentBRL } from '../domain/subscriptions';
import { formatCurrency } from '../domain/formatters';

/**
 * 1-minute guided subscription audit ("Faxina de Assinaturas").
 * Reviews active plans one by one and surfaces projected annual savings with 1-click actions.
 */
export function SubscriptionAuditModal({
  isOpen,
  subscriptions,
  usdRate,
  onUpdateStatus,
  onClose,
}) {
  const [auditItems, setAuditItems] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [usageRatings, setUsageRatings] = useState({});
  const [appliedActions, setAppliedActions] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    const initialActive = subscriptions.filter(
      (subscription) => subscription.status !== 'paused'
    );
    setAuditItems(initialActive);
    setCurrentIndex(0);
    setUsageRatings({});
    setAppliedActions({});
    // Snapshot active subscriptions only when modal opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const cutCandidates = useMemo(() => {
    return auditItems
      .filter((subscription) => {
        const rating = usageRatings[subscription.id];
        return rating === 'rarely' || rating === 'unused';
      })
      .map((subscription) => ({
        ...subscription,
        rating: usageRatings[subscription.id],
        monthlyBrl: getMonthlyEquivalentBRL(subscription, usdRate),
      }))
      .sort((first, second) => second.monthlyBrl - first.monthlyBrl);
  }, [auditItems, usageRatings, usdRate]);

  const potentialMonthlySavings = useMemo(
    () => cutCandidates.reduce((sum, item) => sum + item.monthlyBrl, 0),
    [cutCandidates]
  );

  if (!isOpen) return null;

  const totalCount = auditItems.length;
  const isFinished = totalCount === 0 || currentIndex >= totalCount;
  const currentSubscription = auditItems[currentIndex] || null;

  const handleRateCurrent = (rating) => {
    if (!currentSubscription) return;
    setUsageRatings((previous) => ({
      ...previous,
      [currentSubscription.id]: rating,
    }));
    setCurrentIndex((previous) => previous + 1);
  };

  const handleApplyCandidateAction = (subscriptionId, nextStatus) => {
    onUpdateStatus(subscriptionId, nextStatus);
    setAppliedActions((previous) => ({
      ...previous,
      [subscriptionId]: nextStatus,
    }));
  };

  const handleRestart = () => {
    const freshActive = subscriptions.filter(
      (subscription) => subscription.status !== 'paused'
    );
    setAuditItems(freshActive);
    setCurrentIndex(0);
    setUsageRatings({});
    setAppliedActions({});
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="audit-modal-title"
        onClick={(mouseEvent) => mouseEvent.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-lg rounded-t-2xl sm:rounded-xl shadow-2xl p-5 max-h-[90vh] overflow-y-auto space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="audit-modal-title"
                className="text-sm font-semibold text-white tracking-tight"
              >
                Faxina de Assinaturas
              </h2>
              <p className="text-[11px] text-neutral-400">
                Auditoria rápida para cortar gastos esquecidos
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar auditoria"
            className="min-h-[36px] min-w-[36px] rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {totalCount === 0 && (
          <div className="py-6 text-center space-y-2">
            <p className="text-xs font-medium text-white">
              Nenhuma assinatura ativa para revisar.
            </p>
            <p className="text-[11px] text-neutral-400">
              Adicione seus planos primeiro para fazer a auditoria de economia.
            </p>
          </div>
        )}

        {!isFinished && currentSubscription && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-[11px] text-neutral-400">
              <span>
                Revisando {currentIndex + 1} de {totalCount}
              </span>
              <span className="font-mono">
                {Math.round(((currentIndex + 1) / totalCount) * 100)}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-neutral-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 rounded-full transition-all duration-300"
                style={{ width: `${((currentIndex + 1) / totalCount) * 100}%` }}
              />
            </div>

            <div className="p-4 rounded-xl bg-neutral-950 border border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-white truncate">
                  {currentSubscription.name}
                </h3>
                <span className="text-xs font-mono font-semibold text-emerald-400 shrink-0">
                  {formatCurrency(
                    getMonthlyEquivalentBRL(currentSubscription, usdRate)
                  )}
                  /mês
                </span>
              </div>
              <p className="text-[11px] text-neutral-400">
                {currentSubscription.category} •{' '}
                {formatCurrency(
                  getMonthlyEquivalentBRL(currentSubscription, usdRate) * 12
                )}
                /ano
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-neutral-200 text-center">
                Você usou este serviço nos últimos 30 dias?
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleRateCurrent('used')}
                  className="min-h-[42px] px-3 py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-medium text-xs transition-colors"
                >
                  Sim, uso muito
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCurrent('rarely')}
                  className="min-h-[42px] px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-medium text-xs transition-colors"
                >
                  Uso pouco
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCurrent('unused')}
                  className="min-h-[42px] px-3 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-medium text-xs transition-colors"
                >
                  Quase não usei
                </button>
              </div>
            </div>
          </div>
        )}

        {isFinished && totalCount > 0 && (
          <div className="space-y-4">
            {cutCandidates.length === 0 && (
              <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-center space-y-2">
                <CheckCircle2
                  className="w-8 h-8 text-emerald-400 mx-auto"
                  aria-hidden="true"
                />
                <h3 className="text-sm font-semibold text-white">
                  Tudo sob controle!
                </h3>
                <p className="text-xs text-neutral-300">
                  Você está aproveitando todas as suas assinaturas ativas. Nenhum corte sugerido.
                </p>
              </div>
            )}

            {cutCandidates.length > 0 && (
              <>
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-emerald-300">
                      Economia potencial encontrada
                    </p>
                    <p className="text-xl font-bold font-mono text-white mt-0.5">
                      {formatCurrency(potentialMonthlySavings * 12)}
                      <span className="text-xs font-sans font-normal text-neutral-400">
                        /ano
                      </span>
                    </p>
                  </div>
                  <span className="text-xs font-mono text-emerald-300">
                    {formatCurrency(potentialMonthlySavings)}/mês
                  </span>
                </div>

                <ul className="space-y-2" role="list">
                  {cutCandidates.map((candidate) => (
                    <li
                      key={candidate.id}
                      className="p-3 rounded-xl bg-neutral-950 border border-white/[0.08] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">
                            {candidate.name}
                          </p>
                          <p className="text-[10px] text-neutral-500">
                            {resolveRatingLabel(candidate.rating)} •{' '}
                            {formatCurrency(candidate.monthlyBrl * 12)}/ano
                          </p>
                        </div>
                        <span className="text-xs font-mono font-semibold text-rose-300 shrink-0">
                          {formatCurrency(candidate.monthlyBrl)}/mês
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            handleApplyCandidateAction(candidate.id, 'paused')
                          }
                          disabled={appliedActions[candidate.id] === 'paused'}
                          className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 disabled:opacity-60 text-[11px] font-medium text-neutral-200 inline-flex items-center gap-1 transition-colors"
                        >
                          <PauseCircle className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                          {resolvePauseActionLabel(appliedActions[candidate.id])}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleApplyCandidateAction(candidate.id, 'canceling')
                          }
                          disabled={appliedActions[candidate.id] === 'canceling'}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-60 border border-rose-500/25 text-[11px] font-medium text-rose-300 inline-flex items-center gap-1 transition-colors"
                        >
                          <AlertOctagon className="w-3.5 h-3.5" aria-hidden="true" />
                          {resolveCancelActionLabel(appliedActions[candidate.id])}
                        </button>
                        {candidate.manageUrl && (
                          <a
                            href={candidate.manageUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/10 text-[11px] font-medium text-neutral-300 hover:text-white inline-flex items-center gap-1 transition-colors"
                          >
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            Abrir cancelamento
                          </a>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}

            <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between">
              <button
                type="button"
                onClick={handleRestart}
                className="px-3 py-1.5 rounded-lg text-xs text-neutral-400 hover:text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Refazer auditoria
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg bg-white hover:bg-neutral-200 text-neutral-950 font-semibold text-xs transition-colors"
              >
                Concluir
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default SubscriptionAuditModal;

function resolveRatingLabel(rating) {
  if (rating === 'unused') return 'Quase não usou nos últimos 30 dias';
  return 'Pouco uso nos últimos 30 dias';
}

function resolvePauseActionLabel(appliedStatus) {
  if (appliedStatus === 'paused') return 'Pausada ✓';
  return 'Pausar';
}

function resolveCancelActionLabel(appliedStatus) {
  if (appliedStatus === 'canceling') return 'Marcada ✓';
  return 'Marcar p/ cancelar';
}
