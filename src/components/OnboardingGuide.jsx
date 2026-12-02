import React from 'react';
import {
  Plus,
  Sparkles,
  UserCircle2,
  Target,
  CheckCircle2,
} from 'lucide-react';
import { getQuickStartServices } from '../domain/serviceCatalog';
import { formatCurrency } from '../domain/formatters';

/**
 * First-run welcome guide shown when the user has zero subscriptions.
 * Breaks setup into three clear, actionable steps with 1-click service shortcuts.
 */
export function OnboardingGuide({
  isAuthenticated,
  hasBudget,
  onOpenAddModal,
  onQuickAddService,
  onOpenAccountModal,
  onSetQuickBudget,
}) {
  const quickServices = getQuickStartServices();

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

      {/* Step 1: Quick-start service chips */}
      <div className="p-3.5 rounded-lg bg-neutral-950/70 border border-white/[0.06] space-y-2.5">
        <div className="flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold flex items-center justify-center shrink-0">
            1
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

      {/* Steps 2 and 3 side by side */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3.5 rounded-lg bg-neutral-950/70 border border-white/[0.06] flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <StepNumberBadge stepNumber={2} isCompleted={hasBudget} />
              <p className="text-xs font-medium text-white">
                Defina um teto mensal (opcional)
              </p>
            </div>
            <p className="text-[11px] text-neutral-400 pl-7">
              Receba alertas visuais no painel quando seus gastos chegarem perto do limite.
            </p>
          </div>
          <div className="pl-7">
            <button
              type="button"
              onClick={onSetQuickBudget}
              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/10 text-[11px] font-medium text-neutral-200 hover:text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <Target className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              {resolveBudgetStepLabel(hasBudget)}
            </button>
          </div>
        </div>

        <div className="p-3.5 rounded-lg bg-neutral-950/70 border border-white/[0.06] flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <StepNumberBadge stepNumber={3} isCompleted={isAuthenticated} />
              <p className="text-xs font-medium text-white">
                Salve sua conta na nuvem
              </p>
            </div>
            <p className="text-[11px] text-neutral-400 pl-7">
              {resolveAccountStepDescription(isAuthenticated)}
            </p>
          </div>
          <div className="pl-7">
            <button
              type="button"
              onClick={onOpenAccountModal}
              className="min-h-[34px] px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-medium text-emerald-300 hover:text-white inline-flex items-center gap-1.5 transition-colors"
            >
              <UserCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              {resolveAccountStepButtonLabel(isAuthenticated)}
            </button>
          </div>
        </div>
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

function resolveBudgetStepLabel(hasBudget) {
  if (hasBudget) return 'Orçamento definido (editar)';
  return 'Definir teto de R$ 400/mês';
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
