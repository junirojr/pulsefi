import React, { useState, useMemo } from 'react';
import {
  Check,
  Sparkles,
  UserCircle2,
  LogIn,
  AlertTriangle,
  ArrowRight,
  Upload,
  Wallet,
  CreditCard,
  TrendingUp,
} from 'lucide-react';

const STARTER_FLOWS = [
  {
    id: 'import',
    title: 'Importar meu extrato',
    badge: 'Mais rápido',
    description:
      'Suba PDF, OFX, CSV ou Excel do banco e deixe as regras + IA categorizarem tudo.',
    icon: Upload,
  },
  {
    id: 'cashflow',
    title: 'Calcular sobra do mês',
    badge: 'Recomendado',
    description:
      'Cadastre renda e contas fixas para acompanhar sua Sobra Prevista em tempo real.',
    icon: Wallet,
  },
  {
    id: 'cards',
    title: 'Controlar cartões e assinaturas',
    badge: 'Parcelas',
    description:
      'Veja faturas futuras, parcelas no cartão e receba alertas antes de cobrar.',
    icon: CreditCard,
  },
  {
    id: 'wealth',
    title: 'Metas, dívidas e investimentos',
    badge: 'Patrimônio',
    description:
      'Organize reserva de emergência, quitação de dívidas e carteira em um só painel.',
    icon: TrendingUp,
  },
];

/**
 * First-run landing hero with a goal-oriented starter flow selector.
 * Presents PulseFi as a full personal finance + AI platform and routes newcomers
 * straight into their chosen workflow.
 */
export function WelcomeHeroChecklist({
  onCreateAccountWithFlow,
  onTryGuestWithFlow,
  onOpenLogin,
  onSkipToDashboard,
}) {
  const [selectedFlowId, setSelectedFlowId] = useState('cashflow');

  const activeFlow = useMemo(
    () =>
      STARTER_FLOWS.find((flow) => flow.id === selectedFlowId) ||
      STARTER_FLOWS[0],
    [selectedFlowId]
  );

  return (
    <section
      aria-labelledby="welcome-hero-heading"
      className="bg-neutral-900/80 border border-white/[0.08] rounded-2xl p-5 sm:p-8 subtle-ring grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-start"
    >
      {/* Left column: General personal finance value proposition */}
      <div className="lg:col-span-5 space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-xs font-medium text-emerald-300">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          PulseFi • Finanças Pessoais com IA
        </div>

        <div className="space-y-2.5">
          <h2
            id="welcome-hero-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight font-display"
          >
            Saiba para onde vai seu dinheiro — e quanto sobra no fim do mês.
          </h2>
          <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
            Reúna extrato bancário, contas, cartões, assinaturas, dívidas, metas e investimentos em um só painel — sem planilhas complicadas.
          </p>
        </div>

        <ul className="space-y-2 text-xs text-neutral-200" role="list">
          <li className="flex items-start gap-2">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong className="text-white">Sobra Prevista:</strong> veja quanto vai sobrar após contas, parcelas e assinaturas
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong className="text-white">Importe em segundos:</strong> PDF, OFX, CSV, Excel ou foto de recibo com IA
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong className="text-white">Assistente IA:</strong> tire dúvidas sobre qualquer mês e categorize tudo rápido
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong className="text-white">Privacidade (LGPD):</strong> sincronizado na nuvem entre celular e PC
            </span>
          </li>
        </ul>

        <div className="rounded-xl bg-amber-500/[0.06] border border-amber-500/20 p-3 flex items-start gap-2 text-[11px] text-amber-200/90 leading-relaxed">
          <AlertTriangle
            className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            <strong>Aviso:</strong> sem conta criada, seus dados ficam apenas neste navegador e podem ser perdidos ao limpar o cache.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onOpenLogin}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-xs font-medium text-neutral-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <LogIn className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            Já tenho conta (Entrar)
          </button>

          <button
            type="button"
            onClick={onSkipToDashboard}
            className="min-h-[40px] px-2 py-2 text-xs text-neutral-400 hover:text-white inline-flex items-center gap-1 transition-colors"
          >
            Pular e ir ao painel
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Right column: Interactive starter flow selector (Option B) */}
      <div className="lg:col-span-7 bg-neutral-950/70 border border-white/[0.08] rounded-xl p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white">
            Como você quer começar no PulseFi?
          </h3>
          <p className="text-[11px] text-neutral-400 mt-0.5">
            Escolha seu objetivo principal — você pode usar todos os módulos depois.
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Escolha por onde começar no PulseFi"
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
        >
          {STARTER_FLOWS.map((flow) => {
            const isSelected = flow.id === selectedFlowId;
            const IconComponent = flow.icon;

            return (
              <button
                key={flow.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedFlowId(flow.id)}
                className={`p-3.5 rounded-xl border text-left space-y-2 transition-all ${resolveFlowCardClass(
                  isSelected
                )}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${resolveFlowIconWrapClass(
                        isSelected
                      )}`}
                    >
                      <IconComponent className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-semibold text-white truncate">
                      {flow.title}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[10px] font-medium text-emerald-300 shrink-0">
                    {flow.badge}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-400 leading-relaxed">
                  {flow.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="rounded-lg bg-neutral-900/80 border border-white/[0.06] px-3 py-2.5 text-[11px] text-neutral-400">
          <span className="font-semibold text-white">Fluxo selecionado: </span>
          <span>{activeFlow.description}</span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            type="button"
            onClick={() => onCreateAccountWithFlow(activeFlow.id)}
            className="flex-1 min-h-[42px] px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <UserCircle2 className="w-4 h-4" aria-hidden="true" />
            <span>Criar conta e abrir: {activeFlow.title}</span>
          </button>

          <button
            type="button"
            onClick={() => onTryGuestWithFlow(activeFlow.id)}
            className="min-h-[42px] px-4 py-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/10 text-xs font-medium text-neutral-200 transition-colors"
          >
            Testar sem conta
          </button>
        </div>
      </div>
    </section>
  );
}

function resolveFlowCardClass(isSelected) {
  if (isSelected) {
    return 'bg-emerald-500/10 border-emerald-500/45 shadow-sm';
  }
  return 'bg-neutral-900/70 border-white/[0.08] hover:border-white/20';
}

function resolveFlowIconWrapClass(isSelected) {
  if (isSelected) {
    return 'bg-emerald-500 text-neutral-950';
  }
  return 'bg-neutral-800 text-neutral-400';
}
