import React, { useState } from 'react';
import {
  Plus,
  Sparkles,
  UserCircle2,
  Target,
  CheckCircle2,
  Check,
} from 'lucide-react';
import { getQuickStartServices } from '../domain/serviceCatalog';
import { formatCurrency } from '../domain/formatters';

/**
 * First-run welcome guide shown when the user has zero subscriptions.
 * Breaks setup into three clear, actionable steps with 1-click service shortcuts.
 */
export function OnboardingGuide({
  isAuthenticated,
  monthlyBudget,
  onOpenAddModal,
  onQuickAddService,
  onOpenAccountModal,
  onUpdateBudget,
}) {
  const quickServices = getQuickStartServices();
  const hasBudget = Boolean(monthlyBudget && monthlyBudget > 0);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(() =>
    resolveInitialBudgetDraft(monthlyBudget)
  );

  const handleOpenBudgetEditor = () => {
    setBudgetDraft(resolveInitialBudgetDraft(monthlyBudget));
    setIsEditingBudget(true);
  };

  const handleSubmitBudget = (formEvent) => {
    formEvent.preventDefault();
    const numericBudget = parseFloat(String(budgetDraft).replace(',', '.'));
    const isValidBudget = !isNaN(numericBudget) && numericBudget > 0;
    if (!isValidBudget) return;

    onUpdateBudget(numericBudget);
    setIsEditingBudget(false);
  };

  const handleRemoveBudget = () => {
    onUpdateBudget(null);
    setBudgetDraft('');
    setIsEditingBudget(false);
  };

  return (
    <section
      aria-labelledby="onboarding-guide-heading"
      className="bg-neutral-900/80 border border-emerald-500/20 rounded-xl p-5 sm:p-6 subtle-ring space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-medium text-emerald-300 mb-2">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            Comece em menos de 1 minuto
          </div>
          <h3
            id="onboarding-guide-heading"
            className="text-base font-semibold text-white tracking-tight"
          >
            Organize suas assinaturas em 3 passos simples
          </h3>
          <p className="text-xs text-neutral-400 mt-1">
            Veja quanto gasta por mês, evite cobranças surpresa e sincronize entre dispositivos.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddModal}
          className="min-h-[42px] px-4 py-2 rounded-lg bg-white hover:bg-neutral-200 active:scale-[0.98] text-neutral-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 transition-all shadow-sm"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
          Adicionar 1ª Assinatura
        </button>
      </div>

      {/* Step 1: Create account / Sign in */}
      <div className="p-4 rounded-lg bg-neutral-950/70 border border-emerald-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <StepNumberBadge stepNumber={1} isCompleted={isAuthenticated} />
            <p className="text-xs font-semibold text-white">
              Crie sua conta ou faça login
            </p>
          </div>
          <p className="text-[11px] text-neutral-400 pl-7">
            {resolveAccountStepDescription(isAuthenticated)}
          </p>
        </div>
        <div className="pl-7 sm:pl-0 shrink-0">
          <button
            type="button"
            onClick={onOpenAccountModal}
            className="min-h-[38px] px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-neutral-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-all shadow-sm"
          >
            <UserCircle2 className="w-4 h-4" aria-hidden="true" />
            {resolveAccountStepButtonLabel(isAuthenticated)}
          </button>
        </div>
      </div>

      {/* Step 2: Quick-start service chips */}
      <div className="p-3.5 rounded-lg bg-neutral-950/70 border border-white/[0.06] space-y-2.5">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-white/10 text-neutral-300 text-[11px] font-semibold flex items-center justify-center shrink-0">
            2
          </span>
          <p className="text-xs font-medium text-white">
            Escolha um serviço popular (já vem preenchido) ou cadastre o seu
          </p>
        </div>
        <div className="flex flex-wrap gap-2 pl-7">
          {quickServices.map((service) => (
            <button
              key={service.name}
              type="button"
              onClick={() => onQuickAddService(service)}
              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/10 hover:border-emerald-400/40 text-xs text-neutral-200 hover:text-white inline-flex items-center gap-1.5 transition-all"
            >
              <Plus className="w-3 h-3 text-emerald-400" aria-hidden="true" />
              <span>{service.name}</span>
              <span className="text-[10px] font-mono text-neutral-500">
                {formatCurrency(service.price, service.currency)}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Step 3: Monthly budget (optional) */}
      <div className="p-3.5 rounded-lg bg-neutral-950/70 border border-white/[0.06] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <StepNumberBadge stepNumber={3} isCompleted={hasBudget} />
              <p className="text-xs font-medium text-white">
                Defina um teto mensal (opcional)
              </p>
            </div>
            <p className="text-[11px] text-neutral-400 pl-7">
              {resolveBudgetStepDescription(hasBudget, monthlyBudget)}
            </p>
          </div>
          {!isEditingBudget && (
            <div className="pl-7 sm:pl-0 shrink-0">
              <button
                type="button"
                onClick={handleOpenBudgetEditor}
                className="min-h-[34px] px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/10 text-[11px] font-medium text-neutral-200 hover:text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <Target className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                {resolveBudgetStepLabel(hasBudget)}
              </button>
            </div>
          )}
        </div>

        {isEditingBudget && (
          <form
            onSubmit={handleSubmitBudget}
            className="pl-7 flex flex-wrap items-center gap-2"
          >
            <label htmlFor="onboarding-budget-input" className="sr-only">
              Valor do teto mensal em reais
            </label>
            <div className="relative w-36">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-neutral-500 font-mono">
                R$
              </span>
              <input
                id="onboarding-budget-input"
                type="number"
                min="1"
                step="0.01"
                required
                autoFocus
                value={budgetDraft}
                onChange={(changeEvent) => setBudgetDraft(changeEvent.target.value)}
                placeholder="400,00"
                className="w-full min-h-[36px] bg-neutral-900 border border-white/15 rounded-lg py-1.5 pl-8 pr-2.5 text-xs font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-emerald-400/50"
              />
            </div>
            <button
              type="submit"
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white hover:bg-neutral-200 text-neutral-950 font-semibold text-xs inline-flex items-center gap-1 transition-colors"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              Salvar
            </button>
            {hasBudget && (
              <button
                type="button"
                onClick={handleRemoveBudget}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors"
              >
                Remover
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsEditingBudget(false)}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] text-neutral-400 hover:text-white transition-colors"
            >
              Cancelar
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

function StepNumberBadge({ stepNumber, isCompleted }) {
  if (isCompleted) {
    return (
      <CheckCircle2
        className="w-5 h-5 text-emerald-400 shrink-0"
        aria-hidden="true"
      />
    );
  }
  return (
    <span className="w-5 h-5 rounded-full bg-white/10 text-neutral-300 text-[11px] font-semibold flex items-center justify-center shrink-0">
      {stepNumber}
    </span>
  );
}

function resolveInitialBudgetDraft(monthlyBudget) {
  if (monthlyBudget && monthlyBudget > 0) return String(monthlyBudget);
  return '';
}

function resolveBudgetStepDescription(hasBudget, monthlyBudget) {
  if (hasBudget) {
    return `Teto atual: ${formatCurrency(monthlyBudget)}/mês. Você pode alterar ou remover quando quiser.`;
  }
  return 'Receba alertas visuais no painel quando seus gastos chegarem perto do limite.';
}

function resolveBudgetStepLabel(hasBudget) {
  if (hasBudget) return 'Editar orçamento';
  return 'Definir teto mensal';
}

function resolveAccountStepDescription(isAuthenticated) {
  if (isAuthenticated) {
    return 'Sua conta já está conectada e sincronizando automaticamente.';
  }
  return 'Crie uma conta gratuita para acessar suas assinaturas no celular e no PC.';
}

function resolveAccountStepButtonLabel(isAuthenticated) {
  if (isAuthenticated) return 'Ver minha conta';
  return 'Entrar / Criar conta';
}
