import React, { useState, useMemo } from 'react';
import {
  Check,
  Plus,
  Sparkles,
  UserCircle2,
  LogIn,
  AlertTriangle,
  ArrowRight,
} from 'lucide-react';
import { POPULAR_SERVICES } from '../domain/serviceCatalog';
import { convertToBRL } from '../domain/subscriptions';
import { formatCurrency, formatRateBR } from '../domain/formatters';

const SIMULATOR_SERVICE_NAMES = [
  'Netflix',
  'Spotify Premium',
  'Amazon Prime',
  'YouTube Premium',
  'ChatGPT Plus',
  'GitHub Copilot',
  'iCloud+',
  'SmartFit',
];

/**
 * First-run landing hero paired with a live-calculating subscription checklist.
 * Explains PulseFi's purpose in seconds and lets newcomers import selected services.
 */
export function WelcomeHeroChecklist({
  usdRate,
  onCreateAccountWithServices,
  onTryGuestWithServices,
  onOpenLogin,
  onSkipToDashboard,
}) {
  const simulatorServices = useMemo(
    () =>
      SIMULATOR_SERVICE_NAMES.map((name) =>
        POPULAR_SERVICES.find((service) => service.name === name)
      ).filter(Boolean),
    []
  );

  const [selectedNames, setSelectedNames] = useState([
    'Netflix',
    'Spotify Premium',
    'ChatGPT Plus',
  ]);

  const selectedServices = useMemo(
    () =>
      simulatorServices.filter((service) =>
        selectedNames.includes(service.name)
      ),
    [simulatorServices, selectedNames]
  );

  const estimatedMonthlyBRL = useMemo(
    () =>
      selectedServices.reduce(
        (sum, service) =>
          sum + convertToBRL(service.price, service.currency, usdRate),
        0
      ),
    [selectedServices, usdRate]
  );

  const estimatedAnnualBRL = estimatedMonthlyBRL * 12;

  const toggleServiceSelection = (serviceName) => {
    setSelectedNames((previous) => {
      if (previous.includes(serviceName)) {
        return previous.filter((item) => item !== serviceName);
      }
      return [...previous, serviceName];
    });
  };

  const signupButtonLabel = resolveSignupButtonLabel(selectedServices.length);

  return (
    <section
      aria-labelledby="welcome-hero-heading"
      className="bg-neutral-900/80 border border-white/[0.08] rounded-2xl p-5 sm:p-8 subtle-ring grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-start"
    >
      {/* Left column: Value proposition + account entry */}
      <div className="lg:col-span-5 space-y-5">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-xs font-medium text-emerald-300">
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          PulseFi • Controle de Assinaturas
        </div>

        <div className="space-y-2.5">
          <h2
            id="welcome-hero-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight font-display"
          >
            Descubra quanto você realmente gasta com assinaturas todo mês.
          </h2>
          <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
            Marque ao lado o que você já paga para simular seu gasto anual na hora — depois crie sua conta gratuita para salvar e receber alertas de vencimento.
          </p>
        </div>

        <ul className="space-y-2 text-xs text-neutral-200" role="list">
          <li className="flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Alertas 7 dias antes de cobrar no cartão</span>
          </li>
          <li className="flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Planos em US$ convertidos em R$ automaticamente</span>
          </li>
          <li className="flex items-center gap-2">
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>Sincronizado na nuvem (LGPD) entre celular e PC</span>
          </li>
        </ul>

        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-xs text-amber-100/90 leading-relaxed">
          <AlertTriangle
            className="w-4 h-4 text-amber-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>
            <strong className="font-semibold text-amber-300">Aviso:</strong> sem conta criada, seus dados ficam apenas neste navegador e podem ser perdidos ao limpar o cache.
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onOpenLogin}
            className="min-h-[38px] px-4 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-xs font-medium text-neutral-200 hover:text-white inline-flex items-center gap-1.5 transition-colors"
          >
            <LogIn className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            Já tenho conta (Entrar)
          </button>
          <button
            type="button"
            onClick={onSkipToDashboard}
            className="min-h-[38px] px-3 py-2 rounded-lg text-xs text-neutral-400 hover:text-white inline-flex items-center gap-1 transition-colors"
          >
            <span>Pular e ir ao painel</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Right column: Interactive live checklist simulator */}
      <div className="lg:col-span-7 rounded-xl bg-neutral-950/80 border border-white/[0.08] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">
              Quais destes você paga hoje?
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Clique para marcar ou desmarcar — o cálculo atualiza na hora.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-md bg-neutral-900 border border-white/[0.08] text-[11px] font-mono text-neutral-300">
            US$ 1 = R$ {formatRateBR(usdRate)}
          </span>
        </div>

        <div
          role="group"
          aria-label="Serviços populares para simular"
          className="grid grid-cols-1 sm:grid-cols-2 gap-2"
        >
          {simulatorServices.map((service) => {
            const isSelected = selectedNames.includes(service.name);
            const cardClass = resolveServiceChipClass(isSelected);

            return (
              <button
                key={service.name}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleServiceSelection(service.name)}
                className={`min-h-[48px] px-3 py-2.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-all ${cardClass}`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <SelectionIcon isSelected={isSelected} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {service.name}
                    </p>
                    <p className="text-[11px] text-neutral-500 truncate">
                      {service.category}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono font-semibold text-neutral-200 shrink-0 tabular-nums">
                  {formatCurrency(service.price, service.currency)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="p-4 rounded-xl bg-neutral-900/90 border border-white/[0.08] space-y-3.5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs text-neutral-400">Seu gasto estimado</p>
              <p className="text-2xl font-bold font-mono text-emerald-400 tabular-nums mt-0.5">
                {formatCurrency(estimatedMonthlyBRL)}
                <span className="text-xs font-normal text-neutral-500 font-sans">
                  /mês
                </span>
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-neutral-400">Impacto em 12 meses</p>
              <p className="text-base font-bold font-mono text-white tabular-nums mt-0.5">
                {formatCurrency(estimatedAnnualBRL)}
                <span className="text-xs font-normal text-neutral-500 font-sans">
                  /ano
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="button"
              onClick={() => onCreateAccountWithServices(selectedServices)}
              className="flex-1 min-h-[42px] px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-neutral-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-all shadow-sm"
            >
              <UserCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{signupButtonLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => onTryGuestWithServices(selectedServices)}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 text-xs font-medium text-neutral-300 hover:text-white transition-colors"
            >
              Testar sem conta
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function SelectionIcon({ isSelected }) {
  if (isSelected) {
    return (
      <span className="w-4 h-4 rounded bg-emerald-500 text-neutral-950 flex items-center justify-center shrink-0">
        <Check className="w-3 h-3 stroke-[3]" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="w-4 h-4 rounded bg-neutral-800 border border-white/10 text-neutral-400 flex items-center justify-center shrink-0">
      <Plus className="w-3 h-3" aria-hidden="true" />
    </span>
  );
}

function resolveServiceChipClass(isSelected) {
  if (isSelected) {
    return 'bg-neutral-900 border-emerald-500/60 ring-1 ring-emerald-500/40';
  }
  return 'bg-neutral-900/50 border-white/[0.07] opacity-80 hover:opacity-100 hover:border-white/20';
}

function resolveSignupButtonLabel(selectedCount) {
  if (selectedCount === 1) return 'Criar conta grátis e salvar (1)';
  if (selectedCount > 1) return `Criar conta grátis e salvar (${selectedCount})`;
  return 'Criar conta grátis';
}
