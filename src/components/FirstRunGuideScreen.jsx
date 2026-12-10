import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CreditCard,
  Plus,
  Receipt,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import { DEFAULT_PAYMENT_METHOD } from '../domain/constants';
import { formatCurrency } from '../domain/formatters';
import { resolveUserGreetingName } from '../domain/onboarding';
import { getQuickStartServices } from '../domain/serviceCatalog';
import { toIsoDate } from '../domain/subscriptions';

const QUICK_BILL_PRESETS = [
  { name: 'Aluguel', category: 'Moradia' },
  { name: 'Internet', category: 'Moradia' },
  { name: 'Energia', category: 'Moradia' },
  { name: 'Academia', category: 'Saúde & Fitness' },
];

const QUICK_GOAL_PRESETS = [
  { name: 'Reserva de emergência', kind: 'reserve', targetAmount: '10000' },
  { name: 'Viagem', kind: 'goal', targetAmount: '5000' },
  { name: 'Trocar de celular', kind: 'goal', targetAmount: '4000' },
  { name: 'Entrada de imóvel/carro', kind: 'goal', targetAmount: '25000' },
];

/**
 * Focused post-signup guide shown to newly registered users with zero data.
 * Offers a 3-step quick setup (Income -> Bills/Subscriptions -> Optional Goal)
 * instead of an overwhelming empty dashboard.
 */
export function FirstRunGuideScreen({
  userSession,
  onWizardStart,
  onQuickSaveIncome,
  onQuickSaveBill,
  onQuickSaveSubscription,
  onQuickSaveGoal,
  onFinishWizard,
  onSkipGuide,
}) {
  const [step, setStep] = useState('choice');
  const [incomeDescription, setIncomeDescription] = useState('Salário');
  const [incomeAmount, setIncomeAmount] = useState('');

  const [commitmentMode, setCommitmentMode] = useState('bill');
  const [billName, setBillName] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billCategory, setBillCategory] = useState('Moradia');

  const [subName, setSubName] = useState('');
  const [subAmount, setSubAmount] = useState('');
  const [subCategory, setSubCategory] = useState('Streaming');
  const [subManageUrl, setSubManageUrl] = useState('');
  const [addedCommitments, setAddedCommitments] = useState([]);

  const [goalName, setGoalName] = useState('');
  const [goalTargetAmount, setGoalTargetAmount] = useState('');
  const [goalKind, setGoalKind] = useState('reserve');
  const [goalMonthlyContribution, setGoalMonthlyContribution] = useState('');

  const greetingName = resolveUserGreetingName(userSession);
  const quickServices = getQuickStartServices().slice(0, 4);

  const handleStartWizard = () => {
    onWizardStart();
    setStep('income');
  };

  const handleSubmitIncome = (formEvent) => {
    formEvent.preventDefault();
    const numericAmount = parsePositiveAmount(incomeAmount);
    if (!numericAmount) return;

    onQuickSaveIncome({
      description: incomeDescription.trim() || 'Salário',
      amount: numericAmount,
      expectedDate: toIsoDate(new Date()),
      fundingSource: 'Salário',
      status: 'expected',
      isRecurring: true,
    });
    setStep('commitment');
  };

  const handleSelectBillPreset = (preset) => {
    setBillName(preset.name);
    setBillCategory(preset.category);
  };

  const handleSelectServicePreset = (service) => {
    setSubName(service.name);
    setSubAmount(String(service.price));
    setSubCategory(service.category || 'Streaming');
    setSubManageUrl(service.manageUrl || '');
  };

  const saveCurrentCommitmentIfValid = () => {
    const todayIso = toIsoDate(new Date());

    if (commitmentMode === 'bill') {
      const trimmedName = billName.trim();
      const numericAmount = parsePositiveAmount(billAmount);
      if (!trimmedName || !numericAmount) return false;

      onQuickSaveBill({
        name: trimmedName,
        amount: numericAmount,
        dueDate: todayIso,
        category: billCategory,
        status: 'pending',
        isRecurring: true,
      });
      setAddedCommitments((previous) => [
        ...previous,
        {
          key: `bill_${Date.now()}_${previous.length}`,
          name: trimmedName,
          amount: numericAmount,
          kind: 'bill',
        },
      ]);
      setBillName('');
      setBillAmount('');
      return true;
    }

    const trimmedSubName = subName.trim();
    const numericSubAmount = parsePositiveAmount(subAmount);
    if (!trimmedSubName || !numericSubAmount) return false;

    onQuickSaveSubscription({
      name: trimmedSubName,
      price: numericSubAmount,
      currency: 'BRL',
      cycle: 'monthly',
      category: subCategory,
      workspace: 'Pessoal',
      status: 'active',
      cardMeta: DEFAULT_PAYMENT_METHOD,
      dueDate: todayIso,
      manageUrl: subManageUrl,
    });
    setAddedCommitments((previous) => [
      ...previous,
      {
        key: `sub_${Date.now()}_${previous.length}`,
        name: trimmedSubName,
        amount: numericSubAmount,
        kind: 'subscription',
      },
    ]);
    setSubName('');
    setSubAmount('');
    setSubManageUrl('');
    return true;
  };

  const handleAddAnotherCommitment = (formEvent) => {
    formEvent.preventDefault();
    saveCurrentCommitmentIfValid();
  };

  const handleContinueToGoal = () => {
    saveCurrentCommitmentIfValid();
    setStep('goal');
  };

  const handleSelectGoalPreset = (preset) => {
    setGoalName(preset.name);
    setGoalKind(preset.kind);
    setGoalTargetAmount(preset.targetAmount);
  };

  const handleSubmitGoal = (formEvent) => {
    formEvent.preventDefault();
    const trimmedGoalName = goalName.trim();
    const numericTarget = parsePositiveAmount(goalTargetAmount);
    if (!trimmedGoalName || !numericTarget) return;

    const numericMonthly = parsePositiveAmount(goalMonthlyContribution) || 0;
    onQuickSaveGoal({
      name: trimmedGoalName,
      kind: goalKind,
      targetAmount: numericTarget,
      currentAmount: 0,
      monthlyContribution: numericMonthly,
    });
    onFinishWizard();
  };

  const hasCurrentDraft = hasPendingCommitmentDraft({
    commitmentMode,
    billName,
    billAmount,
    subName,
    subAmount,
  });

  return (
    <section
      aria-labelledby="first-run-guide-heading"
      className="max-w-xl mx-auto my-2 sm:my-6 bg-neutral-900/80 border border-white/[0.08] rounded-2xl p-6 sm:p-8 subtle-ring"
    >
      {step === 'choice' && (
        <div className="space-y-6">
          <div className="space-y-2.5 text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-medium text-emerald-300">
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              Primeiros passos
            </div>
            <h2
              id="first-run-guide-heading"
              className="text-xl sm:text-2xl font-bold tracking-tight text-white font-display"
            >
              {resolveGreetingHeading(greetingName)}
            </h2>
            <p className="text-xs sm:text-sm text-neutral-400 leading-relaxed">
              Informe sua renda e principais contas em 30 segundos para ver quanto sobra no mês.
            </p>
          </div>

          <button
            type="button"
            onClick={handleStartWizard}
            className="w-full p-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-[0.99] text-neutral-950 text-left flex items-center justify-between gap-4 transition-all shadow-lg shadow-emerald-500/15"
          >
            <div className="flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-lg bg-neutral-950/15 flex items-center justify-center shrink-0 mt-0.5">
                <Wallet className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold">Começar agora (30s)</p>
                <p className="text-xs text-neutral-900/80 mt-0.5 leading-snug">
                  3 passos rápidos: renda, contas fixas e sua 1ª meta (opcional).
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>

          <div className="pt-1 text-center">
            <button
              type="button"
              onClick={onSkipGuide}
              className="min-h-[38px] px-3 py-1.5 text-xs text-neutral-400 hover:text-white inline-flex items-center gap-1 transition-colors"
            >
              Pular guia e explorar o painel
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {step === 'income' && (
        <form onSubmit={handleSubmitIncome} className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setStep('choice')}
              className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs text-neutral-400 hover:text-white hover:bg-white/5 inline-flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Voltar
            </button>
            <span className="text-[11px] font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
              Passo 1 de 3
            </span>
          </div>

          <div className="space-y-1.5">
            <h2
              id="first-run-guide-heading"
              className="text-lg sm:text-xl font-bold tracking-tight text-white font-display"
            >
              Qual é sua renda mensal aproximada?
            </h2>
            <p className="text-xs text-neutral-400">
              Usamos esse valor para calcular sua Sobra Prevista no mês.
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="guide-income-description"
                className="block text-[11px] font-medium text-neutral-300 mb-1.5"
              >
                Descrição
              </label>
              <input
                id="guide-income-description"
                type="text"
                value={incomeDescription}
                onChange={(event) => setIncomeDescription(event.target.value)}
                placeholder="Ex: Salário"
                className="w-full min-h-[42px] bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-emerald-400/50"
              />
            </div>

            <div>
              <label
                htmlFor="guide-income-amount"
                className="block text-[11px] font-medium text-neutral-300 mb-1.5"
              >
                Valor mensal (R$)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-neutral-500 font-mono">
                  R$
                </span>
                <input
                  id="guide-income-amount"
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  autoFocus
                  value={incomeAmount}
                  onChange={(event) => setIncomeAmount(event.target.value)}
                  placeholder="4500,00"
                  className="w-full min-h-[44px] bg-neutral-950 border border-white/10 rounded-lg py-2 pl-9 pr-3 text-sm font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-emerald-400/50"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
            <button
              type="submit"
              className="w-full sm:flex-1 min-h-[42px] px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              Continuar
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setStep('commitment')}
              className="min-h-[38px] px-3 py-2 text-xs text-neutral-400 hover:text-white transition-colors"
            >
              Pular este passo
            </button>
          </div>
        </form>
      )}

      {step === 'commitment' && (
        <form onSubmit={handleAddAnotherCommitment} className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setStep('income')}
              className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs text-neutral-400 hover:text-white hover:bg-white/5 inline-flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Voltar
            </button>
            <span className="text-[11px] font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
              Passo 2 de 3
            </span>
          </div>

          <div className="space-y-1.5">
            <h2
              id="first-run-guide-heading"
              className="text-lg sm:text-xl font-bold tracking-tight text-white font-display"
            >
              Adicione suas contas fixas ou assinaturas
            </h2>
            <p className="text-xs text-neutral-400">
              Adicione quantas quiser agora — ou continue para o painel quando estiver pronto.
            </p>
          </div>

          {addedCommitments.length > 0 && (
            <div className="rounded-xl bg-neutral-950/70 border border-emerald-500/20 p-3 space-y-2">
              <p className="text-[11px] font-semibold text-emerald-300">
                Adicionadas agora ({addedCommitments.length})
              </p>
              <ul className="space-y-1.5" role="list">
                {addedCommitments.map((item) => (
                  <li
                    key={item.key}
                    className="flex items-center justify-between gap-2 text-xs text-neutral-200"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Check
                        className="w-3.5 h-3.5 text-emerald-400 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium">{item.name}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/5 text-neutral-400 shrink-0">
                        {resolveCommitmentKindLabel(item.kind)}
                      </span>
                    </div>
                    <span className="font-mono text-neutral-300 shrink-0">
                      {formatCurrency(item.amount, 'BRL')}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div
            role="tablist"
            aria-label="Tipo do primeiro gasto"
            className="grid grid-cols-2 gap-1.5 bg-neutral-950 p-1 rounded-lg border border-white/[0.08]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={commitmentMode === 'bill'}
              onClick={() => setCommitmentMode('bill')}
              className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${resolveModeTabClass(
                commitmentMode === 'bill'
              )}`}
            >
              <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
              Conta fixa
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={commitmentMode === 'subscription'}
              onClick={() => setCommitmentMode('subscription')}
              className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${resolveModeTabClass(
                commitmentMode === 'subscription'
              )}`}
            >
              <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
              Assinatura
            </button>
          </div>

          {commitmentMode === 'bill' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_BILL_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => handleSelectBillPreset(preset)}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 hover:border-emerald-400/40 text-[11px] text-neutral-200 transition-colors"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="guide-bill-name"
                    className="block text-[11px] font-medium text-neutral-300 mb-1.5"
                  >
                    Nome da conta
                  </label>
                  <input
                    id="guide-bill-name"
                    type="text"
                    required
                    value={billName}
                    onChange={(event) => setBillName(event.target.value)}
                    placeholder="Ex: Aluguel"
                    className="w-full min-h-[42px] bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-emerald-400/50"
                  />
                </div>
                <div>
                  <label
                    htmlFor="guide-bill-amount"
                    className="block text-[11px] font-medium text-neutral-300 mb-1.5"
                  >
                    Valor (R$)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-neutral-500 font-mono">
                      R$
                    </span>
                    <input
                      id="guide-bill-amount"
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={billAmount}
                      onChange={(event) => setBillAmount(event.target.value)}
                      placeholder="1500,00"
                      className="w-full min-h-[42px] bg-neutral-950 border border-white/10 rounded-lg py-2 pl-9 pr-3 text-xs font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-emerald-400/50"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {commitmentMode === 'subscription' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {quickServices.map((service) => (
                  <button
                    key={service.name}
                    type="button"
                    onClick={() => handleSelectServicePreset(service)}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 hover:border-emerald-400/40 text-[11px] text-neutral-200 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>{service.name}</span>
                    <span className="text-[10px] font-mono text-neutral-500">
                      {formatCurrency(service.price, service.currency)}
                    </span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="guide-sub-name"
                    className="block text-[11px] font-medium text-neutral-300 mb-1.5"
                  >
                    Nome do serviço
                  </label>
                  <input
                    id="guide-sub-name"
                    type="text"
                    required
                    value={subName}
                    onChange={(event) => setSubName(event.target.value)}
                    placeholder="Ex: Netflix"
                    className="w-full min-h-[42px] bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-emerald-400/50"
                  />
                </div>
                <div>
                  <label
                    htmlFor="guide-sub-amount"
                    className="block text-[11px] font-medium text-neutral-300 mb-1.5"
                  >
                    Valor mensal (R$)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-neutral-500 font-mono">
                      R$
                    </span>
                    <input
                      id="guide-sub-amount"
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={subAmount}
                      onChange={(event) => setSubAmount(event.target.value)}
                      placeholder="44,90"
                      className="w-full min-h-[42px] bg-neutral-950 border border-white/10 rounded-lg py-2 pl-9 pr-3 text-xs font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-emerald-400/50"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
            <button
              type="submit"
              className="w-full sm:w-auto min-h-[42px] px-4 py-2.5 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/15 hover:border-emerald-400/40 text-white font-medium text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              Adicionar e colocar outra
            </button>
            <button
              type="button"
              onClick={handleContinueToGoal}
              className="w-full sm:flex-1 min-h-[42px] px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>
                {resolveContinueButtonLabel(addedCommitments.length, hasCurrentDraft)}
              </span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </form>
      )}

      {step === 'goal' && (
        <form onSubmit={handleSubmitGoal} className="space-y-5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setStep('commitment')}
              className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs text-neutral-400 hover:text-white hover:bg-white/5 inline-flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Voltar
            </button>
            <span className="text-[11px] font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full">
              Passo 3 de 3 • opcional
            </span>
          </div>

          <div className="space-y-1.5">
            <h2
              id="first-run-guide-heading"
              className="text-lg sm:text-xl font-bold tracking-tight text-white font-display"
            >
              Qual é sua 1ª meta financeira?
            </h2>
            <p className="text-xs text-neutral-400">
              Defina um objetivo para acompanhar quanto falta e quanto guardar por mês.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_GOAL_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => handleSelectGoalPreset(preset)}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-neutral-950 hover:bg-neutral-800 border border-white/10 hover:border-emerald-400/40 text-[11px] text-neutral-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <Target className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                <span>{preset.name}</span>
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="guide-goal-name"
                className="block text-[11px] font-medium text-neutral-300 mb-1.5"
              >
                Nome da meta
              </label>
              <input
                id="guide-goal-name"
                type="text"
                required
                value={goalName}
                onChange={(event) => setGoalName(event.target.value)}
                placeholder="Ex: Reserva de emergência"
                className="w-full min-h-[42px] bg-neutral-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-emerald-400/50"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="guide-goal-target"
                  className="block text-[11px] font-medium text-neutral-300 mb-1.5"
                >
                  Valor objetivo (R$)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-neutral-500 font-mono">
                    R$
                  </span>
                  <input
                    id="guide-goal-target"
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={goalTargetAmount}
                    onChange={(event) => setGoalTargetAmount(event.target.value)}
                    placeholder="10000,00"
                    className="w-full min-h-[42px] bg-neutral-950 border border-white/10 rounded-lg py-2 pl-9 pr-3 text-xs font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-emerald-400/50"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="guide-goal-monthly"
                  className="block text-[11px] font-medium text-neutral-300 mb-1.5"
                >
                  Guardar por mês (opcional, R$)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-neutral-500 font-mono">
                    R$
                  </span>
                  <input
                    id="guide-goal-monthly"
                    type="number"
                    min="0"
                    step="0.01"
                    value={goalMonthlyContribution}
                    onChange={(event) =>
                      setGoalMonthlyContribution(event.target.value)
                    }
                    placeholder="500,00"
                    className="w-full min-h-[42px] bg-neutral-950 border border-white/10 rounded-lg py-2 pl-9 pr-3 text-xs font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-emerald-400/50"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-1">
            <button
              type="submit"
              className="w-full sm:flex-1 min-h-[42px] px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              Salvar meta e abrir painel
            </button>
            <button
              type="button"
              onClick={onFinishWizard}
              className="min-h-[38px] px-3 py-2 text-xs text-neutral-400 hover:text-white transition-colors"
            >
              Pular e abrir painel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function resolveGreetingHeading(greetingName) {
  if (greetingName) {
    return `Olá, ${greetingName}! Vamos configurar seu mês?`;
  }
  return 'Tudo pronto! Vamos configurar seu mês?';
}

function resolveModeTabClass(isSelected) {
  if (isSelected) {
    return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
  }
  return 'text-neutral-400 hover:text-white';
}

function parsePositiveAmount(rawValue) {
  const numericValue = parseFloat(String(rawValue || '').replace(',', '.'));
  if (isNaN(numericValue) || numericValue <= 0) return null;
  return numericValue;
}

function hasPendingCommitmentDraft({
  commitmentMode,
  billName,
  billAmount,
  subName,
  subAmount,
}) {
  if (commitmentMode === 'bill') {
    return Boolean(billName.trim() && parsePositiveAmount(billAmount));
  }
  return Boolean(subName.trim() && parsePositiveAmount(subAmount));
}

function resolveCommitmentKindLabel(kind) {
  if (kind === 'subscription') return 'Assinatura';
  return 'Conta fixa';
}

function resolveContinueButtonLabel(addedCount, hasCurrentDraft) {
  if (hasCurrentDraft) return 'Salvar e continuar';
  if (addedCount > 0) return `Continuar (${addedCount})`;
  return 'Continuar';
}
