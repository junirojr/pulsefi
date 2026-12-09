import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Sparkles,
  MessageSquare,
  Camera,
  Tags,
  Send,
  ShieldCheck,
  Cloud,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Upload,
} from 'lucide-react';
import { LEDGER_CATEGORIES } from '../domain/constants';
import { formatCurrency } from '../domain/formatters';

const QUICK_PROMPTS = [
  'Faça um resumo objetivo do meu mês.',
  'Onde posso economizar olhando meus gastos e assinaturas?',
  'Como estão minhas metas, dívidas e investimentos?',
];

/**
 * Accessible AI Assistant modal with 3 cost-optimized capabilities:
 * 1. Financial Q&A using compact PII-free summaries
 * 2. Receipt photo OCR with user confirmation
 * 3. Hybrid "Outros" categorization (rules/cache at R$0 + batched AI)
 */
export function AiAssistantModal({
  isOpen,
  onClose,
  aiState,
  financialContext,
  transactions = [],
  categorizationRules = [],
  categories = [],
  onSaveTransaction,
  onRecategorizeBatch,
  onSaveCategorizationRule,
  onOpenCloudModal,
  onShowToast,
}) {
  const [activeTab, setActiveTab] = useState('chat');
  const [questionDraft, setQuestionDraft] = useState('');
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState('');
  const [receiptDraft, setReceiptDraft] = useState(null);
  const [categorizationResult, setCategorizationResult] = useState(null);
  const [autoLearnRules, setAutoLearnRules] = useState(true);

  const {
    isCloudReady,
    hasConsent,
    quota,
    chatMessages,
    isLoading,
    error,
    acceptConsent,
    revokeConsent,
    clearChat,
    refreshQuota,
    askQuestion,
    parseReceiptImage,
    runHybridCategorization,
  } = aiState;

  useEffect(() => {
    if (!isOpen) return;

    setQuestionDraft('');
    setReceiptPreviewUrl('');
    setReceiptDraft(null);
    setCategorizationResult(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !isCloudReady || !hasConsent) return;
    refreshQuota();
  }, [isOpen, isCloudReady, hasConsent, refreshQuota]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const validCategories = useMemo(() => {
    const merged = new Set(LEDGER_CATEGORIES.map((item) => item.id));
    for (const item of categories) {
      if (typeof item === 'string' && item.trim()) {
        merged.add(item.trim());
        continue;
      }
      if (item && typeof item.id === 'string' && item.id.trim()) {
        merged.add(item.id.trim());
      }
    }
    return Array.from(merged);
  }, [categories]);

  const uncategorizedCount = useMemo(
    () => countUncategorizedTransactions(transactions),
    [transactions]
  );

  if (!isOpen) return null;

  const handleAskSubmit = async (formEvent) => {
    formEvent.preventDefault();
    const trimmed = questionDraft.trim();
    if (!trimmed || isLoading) return;
    setQuestionDraft('');
    await askQuestion({ question: trimmed, financialContext, transactions });
  };

  const handleQuickPrompt = async (promptText) => {
    if (isLoading) return;
    await askQuestion({ question: promptText, financialContext, transactions });
  };

  const handleReceiptFileChange = async (changeEvent) => {
    const selectedFile = changeEvent.target.files?.[0];
    changeEvent.target.value = '';
    if (!selectedFile) return;

    const extracted = await parseReceiptImage({
      file: selectedFile,
      validCategories,
    });
    if (!extracted) return;

    setReceiptPreviewUrl(extracted.previewUrl);
    setReceiptDraft(extracted.draft);
  };

  const handleConfirmReceipt = (formEvent) => {
    formEvent.preventDefault();
    if (!receiptDraft) return;
    const numericAmount = Number(receiptDraft.amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return;

    onSaveTransaction({
      ...receiptDraft,
      amount: Math.round(numericAmount * 100) / 100,
    });
    onShowToast('Lançamento do recibo salvo no extrato!');
    setReceiptDraft(null);
    setReceiptPreviewUrl('');
  };

  const handleAnalyzeUncategorized = async () => {
    const result = await runHybridCategorization({
      transactions,
      rules: categorizationRules,
      validCategories,
    });
    if (!result) return;
    setCategorizationResult(result);
  };

  const handleUpdateSuggestedCategory = (itemId, nextCategory) => {
    setCategorizationResult((previous) => {
      if (!previous) return previous;

      const targetItem = previous.updates.find((item) => item.id === itemId);
      const nextUpdates = previous.updates.map((item) => {
        if (item.id === itemId) {
          return { ...item, category: nextCategory };
        }
        return item;
      });

      const targetDesc = String(targetItem?.description || '').toLowerCase();
      const nextRules = previous.suggestedRules
        .map((rule) => {
          const pattern = String(rule.pattern || '').toLowerCase();
          if (pattern && targetDesc.includes(pattern)) {
            return { ...rule, category: nextCategory };
          }
          return rule;
        })
        .filter((rule) => rule.category && rule.category !== 'Outros');

      return {
        ...previous,
        updates: nextUpdates,
        suggestedRules: nextRules,
      };
    });
  };

  const activeCategorizationUpdates = useMemo(() => {
    if (!categorizationResult || !Array.isArray(categorizationResult.updates)) {
      return [];
    }
    return categorizationResult.updates.filter(
      (item) => item.category && item.category !== 'Outros'
    );
  }, [categorizationResult]);

  const handleApplyCategorizations = () => {
    if (!categorizationResult || activeCategorizationUpdates.length === 0) return;

    const updatedCount = onRecategorizeBatch(
      activeCategorizationUpdates.map((item) => ({
        id: item.id,
        category: item.category,
      }))
    );

    let rulesCreated = 0;
    if (autoLearnRules && categorizationResult.suggestedRules.length > 0) {
      for (const ruleDraft of categorizationResult.suggestedRules) {
        onSaveCategorizationRule(ruleDraft);
        rulesCreated += 1;
      }
    }

    onShowToast(
      resolveApplyCategorizationToast(updatedCount, rulesCreated)
    );
    setCategorizationResult(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={(clickEvent) => {
        if (clickEvent.target === clickEvent.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ai-assistant-modal-title"
        className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-neutral-950 border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="ai-assistant-modal-title"
                className="text-sm font-semibold text-white truncate"
              >
                Assistente IA PulseFi
              </h2>
              <p className="text-[11px] text-neutral-400 truncate">
                Regras locais primeiro (R$ 0) • IA sob demanda
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isCloudReady && hasConsent && (
              <span
                title="Ações de IA restantes neste mês"
                className="px-2.5 py-1 rounded-full bg-neutral-900 border border-white/10 text-[11px] font-mono text-neutral-300"
              >
                {quota.remaining}/{quota.limit} mês
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar assistente IA"
              className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!isCloudReady && (
            <div className="rounded-xl bg-neutral-900/80 border border-white/[0.08] p-5 space-y-3">
              <div className="flex items-start gap-3">
                <Cloud className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1.5">
                  <h3 className="text-sm font-semibold text-white">
                    Conecte sua conta na nuvem para usar a IA
                  </h3>
                  <p className="text-xs text-neutral-400 leading-relaxed">
                    Por segurança e controle de cota, o Assistente IA roda autenticado via Supabase Edge Function (sem expor chaves no navegador).
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCloudModal();
                }}
                className="min-h-[38px] px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs transition-colors"
              >
                Entrar ou criar conta gratuita
              </button>
            </div>
          )}

          {isCloudReady && !hasConsent && (
            <div className="rounded-xl bg-neutral-900/80 border border-emerald-500/20 p-5 space-y-3">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1.5">
                  <h3 className="text-sm font-semibold text-white">
                    Privacidade e Consentimento (LGPD)
                  </h3>
                  <ul className="text-xs text-neutral-400 space-y-1 list-disc pl-4">
                    <li>Enviamos apenas resumos numéricos ou descrições mascaradas (sem CPF, e-mail ou conta).</li>
                    <li>Regras locais e cache resolvem padrões conhecidos a custo R$ 0 antes de chamar a IA.</li>
                    <li>Você pode desativar o recurso a qualquer momento.</li>
                  </ul>
                </div>
              </div>
              <button
                type="button"
                onClick={acceptConsent}
                className="min-h-[38px] px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs transition-colors"
              >
                Ativar Assistente IA
              </button>
            </div>
          )}

          {isCloudReady && hasConsent && (
            <>
              <div
                role="tablist"
                aria-label="Funcionalidades do Assistente IA"
                className="grid grid-cols-3 gap-1.5 p-1 bg-neutral-900 rounded-xl border border-white/[0.06]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'chat'}
                  onClick={() => setActiveTab('chat')}
                  className={`min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${resolveTabClass(
                    activeTab === 'chat'
                  )}`}
                >
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tirar Dúvidas</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'receipt'}
                  onClick={() => setActiveTab('receipt')}
                  className={`min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${resolveTabClass(
                    activeTab === 'receipt'
                  )}`}
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ler Recibo</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'categorize'}
                  onClick={() => setActiveTab('categorize')}
                  className={`min-h-[36px] px-2 py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${resolveTabClass(
                    activeTab === 'categorize'
                  )}`}
                >
                  <Tags className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Categorizar ({uncategorizedCount})</span>
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              {activeTab === 'chat' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_PROMPTS.map((promptText) => (
                      <button
                        key={promptText}
                        type="button"
                        disabled={isLoading}
                        onClick={() => handleQuickPrompt(promptText)}
                        className="px-2.5 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-white/[0.08] text-[11px] text-neutral-300 transition-colors disabled:opacity-50"
                      >
                        {promptText}
                      </button>
                    ))}
                  </div>

                  <div className="min-h-[180px] max-h-[280px] overflow-y-auto space-y-2.5 p-3 rounded-xl bg-neutral-900/60 border border-white/[0.06]">
                    {chatMessages.length === 0 && (
                      <p className="text-xs text-neutral-500 text-center py-8">
                        Pergunte sobre seu mês, assinaturas, metas, dívidas ou investimentos.
                      </p>
                    )}

                    {chatMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`p-3 rounded-xl text-xs leading-relaxed whitespace-pre-line ${resolveMessageClass(
                          msg.role
                        )}`}
                      >
                        {renderFormattedMessage(msg.text)}
                      </div>
                    ))}

                    {isLoading && (
                      <div className="flex items-center gap-2 text-xs text-neutral-400 px-2 py-1">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        <span>Analisando seu resumo...</span>
                      </div>
                    )}
                  </div>

                  <form onSubmit={handleAskSubmit} className="flex items-center gap-2">
                    <label htmlFor="ai-chat-question-input" className="sr-only">
                      Sua dúvida financeira
                    </label>
                    <input
                      id="ai-chat-question-input"
                      type="text"
                      value={questionDraft}
                      onChange={(event) => setQuestionDraft(event.target.value)}
                      placeholder="Ex: Quanto gastei com alimentação este mês?"
                      maxLength={500}
                      className="flex-1 min-h-[38px] px-3 py-2 rounded-lg bg-neutral-900 border border-white/10 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500/50"
                    />
                    <button
                      type="submit"
                      disabled={!questionDraft.trim() || isLoading}
                      className="min-h-[38px] px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-neutral-950 font-semibold text-xs inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Enviar</span>
                    </button>
                    {chatMessages.length > 0 && (
                      <button
                        type="button"
                        onClick={clearChat}
                        aria-label="Limpar conversa"
                        title="Limpar conversa"
                        className="min-h-[38px] px-2.5 rounded-lg bg-neutral-900 border border-white/10 text-neutral-400 hover:text-white transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </form>
                </div>
              )}

              {activeTab === 'receipt' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-dashed border-white/15 bg-neutral-900/50 p-4 text-center space-y-2">
                    <label
                      htmlFor="ai-receipt-file-input"
                      className="inline-flex items-center gap-2 min-h-[38px] px-4 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-white/10 text-xs font-medium text-white cursor-pointer transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Selecionar foto de recibo ou nota</span>
                    </label>
                    <input
                      id="ai-receipt-file-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleReceiptFileChange}
                      className="hidden"
                    />
                    <p className="text-[11px] text-neutral-500">
                      A imagem é comprimida no navegador antes do envio para economizar cota e dados.
                    </p>
                  </div>

                  {isLoading && (
                    <div className="flex items-center justify-center gap-2 py-6 text-xs text-neutral-400">
                      <Loader2 className="w-4 h-4 animate-spin text-emerald-400" aria-hidden="true" />
                      <span>Extraindo dados do recibo...</span>
                    </div>
                  )}

                  {receiptDraft && (
                    <form
                      onSubmit={handleConfirmReceipt}
                      className="rounded-xl bg-neutral-900/80 border border-white/10 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold text-white">
                          Confira antes de lançar no Extrato
                        </h3>
                        {receiptPreviewUrl && (
                          <img
                            src={receiptPreviewUrl}
                            alt="Pré-visualização do recibo"
                            className="w-10 h-10 rounded object-cover border border-white/10"
                          />
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="receipt-desc-input"
                            className="block text-[11px] text-neutral-400 mb-1"
                          >
                            Descrição
                          </label>
                          <input
                            id="receipt-desc-input"
                            type="text"
                            value={receiptDraft.description}
                            onChange={(e) =>
                              setReceiptDraft({ ...receiptDraft, description: e.target.value })
                            }
                            required
                            className="w-full px-3 py-1.5 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="receipt-amount-input"
                            className="block text-[11px] text-neutral-400 mb-1"
                          >
                            Valor (R$)
                          </label>
                          <input
                            id="receipt-amount-input"
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={receiptDraft.amount}
                            onChange={(e) =>
                              setReceiptDraft({ ...receiptDraft, amount: e.target.value })
                            }
                            required
                            className="w-full px-3 py-1.5 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white font-mono"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="receipt-date-input"
                            className="block text-[11px] text-neutral-400 mb-1"
                          >
                            Data
                          </label>
                          <input
                            id="receipt-date-input"
                            type="date"
                            value={receiptDraft.occurredDate}
                            onChange={(e) =>
                              setReceiptDraft({ ...receiptDraft, occurredDate: e.target.value })
                            }
                            required
                            className="w-full px-3 py-1.5 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="receipt-category-select"
                            className="block text-[11px] text-neutral-400 mb-1"
                          >
                            Categoria
                          </label>
                          <select
                            id="receipt-category-select"
                            value={receiptDraft.category}
                            onChange={(e) =>
                              setReceiptDraft({ ...receiptDraft, category: e.target.value })
                            }
                            className="w-full px-3 py-1.5 rounded-lg bg-neutral-950 border border-white/10 text-xs text-white"
                          >
                            {validCategories.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex justify-end gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setReceiptDraft(null);
                            setReceiptPreviewUrl('');
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg bg-neutral-800 text-xs text-neutral-300"
                        >
                          Descartar
                        </button>
                        <button
                          type="submit"
                          className="min-h-[36px] px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Confirmar e lançar ({formatCurrency(Number(receiptDraft.amount) || 0)})</span>
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {activeTab === 'categorize' && (
                <div className="space-y-4">
                  <div className="rounded-xl bg-neutral-900/70 border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-white">
                        {uncategorizedCount} lançamento(s) em &ldquo;Outros&rdquo;
                      </p>
                      <p className="text-[11px] text-neutral-400">
                        Regras e cache local rodam grátis; só o restante vai em 1 único lote para IA.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={uncategorizedCount === 0 || isLoading}
                      onClick={handleAnalyzeUncategorized}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-neutral-950 font-semibold text-xs inline-flex items-center gap-1.5 shrink-0"
                    >
                      {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                      <span>Analisar com Regra + IA</span>
                    </button>
                  </div>

                  {categorizationResult && (
                    <div className="rounded-xl bg-neutral-900/80 border border-white/10 p-4 space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2 py-1 rounded-md bg-emerald-500/15 text-emerald-300">
                          {categorizationResult.localCount} grátis (regras/cache)
                        </span>
                        <span className="px-2 py-1 rounded-md bg-indigo-500/15 text-indigo-300">
                          {categorizationResult.aiCount} via IA
                        </span>
                      </div>

                      {categorizationResult.updates.length === 0 && (
                        <p className="text-xs text-neutral-400">
                          Nenhuma sugestão de categoria encontrada para os itens atuais.
                        </p>
                      )}

                      {categorizationResult.updates.length > 0 && (
                        <>
                          <div className="max-h-56 overflow-y-auto divide-y divide-white/[0.06] border border-white/[0.06] rounded-lg">
                            {categorizationResult.updates.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                              >
                                <span className="text-neutral-300 truncate min-w-0">
                                  {item.description}
                                </span>
                                <select
                                  aria-label={`Categoria para ${item.description}`}
                                  value={item.category}
                                  onChange={(changeEvent) =>
                                    handleUpdateSuggestedCategory(
                                      item.id,
                                      changeEvent.target.value
                                    )
                                  }
                                  className="shrink-0 max-w-[170px] px-2 py-1 rounded-md bg-neutral-950 border border-white/10 text-xs font-medium text-emerald-400 focus:outline-none focus:border-emerald-500/50"
                                >
                                  {validCategories.map((cat) => (
                                    <option key={cat} value={cat}>
                                      {cat}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ))}
                          </div>

                          {categorizationResult.suggestedRules.length > 0 && (
                            <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={autoLearnRules}
                                onChange={(e) => setAutoLearnRules(e.target.checked)}
                                className="rounded border-white/20 bg-neutral-950 text-emerald-500"
                              />
                              <span>
                                Salvar {categorizationResult.suggestedRules.length} regra(s) automática(s) (custo R$ 0 nas próximas)
                              </span>
                            </label>
                          )}

                          <div className="flex justify-end">
                            <button
                              type="button"
                              disabled={activeCategorizationUpdates.length === 0}
                              onClick={handleApplyCategorizations}
                              className="min-h-[36px] px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-neutral-950 font-semibold text-xs inline-flex items-center gap-1.5"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                Aplicar {activeCategorizationUpdates.length} categorizações
                              </span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px] text-neutral-500">
                <span>Dados mascarados antes do envio.</span>
                <button
                  type="button"
                  onClick={revokeConsent}
                  className="text-neutral-400 hover:text-rose-400 underline transition-colors"
                >
                  Revogar consentimento IA
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function renderFormattedMessage(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={index} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

function countUncategorizedTransactions(transactions) {
  if (!Array.isArray(transactions)) return 0;
  let count = 0;
  for (const tx of transactions) {
    const cat = String(tx?.category || '').trim();
    if (!cat || cat === 'Outros') count += 1;
  }
  return count;
}

function resolveTabClass(isActive) {
  if (isActive) return 'bg-neutral-800 text-white shadow-sm';
  return 'text-neutral-400 hover:text-white';
}

function resolveMessageClass(role) {
  if (role === 'user') {
    return 'bg-emerald-500/15 border border-emerald-500/25 text-emerald-100 ml-8';
  }
  return 'bg-neutral-950 border border-white/[0.08] text-neutral-200 mr-6';
}

function resolveApplyCategorizationToast(updatedCount, rulesCreated) {
  if (rulesCreated > 0) {
    return `${updatedCount} lançamento(s) categorizado(s) e ${rulesCreated} regra(s) aprendida(s)!`;
  }
  return `${updatedCount} lançamento(s) categorizado(s)!`;
}

export default AiAssistantModal;
