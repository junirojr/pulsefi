import { useState, useEffect, useCallback } from 'react';
import {
  AI_DEFAULT_MONTHLY_LIMIT,
  AI_MAX_BATCH_SIZE,
} from '../domain/constants';
import {
  enrichContextForQuestion,
  mergeAiCategorizationResults,
  normalizeReceiptExtraction,
  planHybridCategorization,
  sanitizeTextForAi,
} from '../domain/aiAssistant';
import {
  canUseCloudAi,
  compressReceiptImageToBase64,
  invokeAiAssistant,
  loadAiCategoryCache,
  loadAiConsent,
  saveAiCategoryCache,
  saveAiConsent,
} from '../services/aiAssistantService';

const DEFAULT_QUOTA = {
  used: 0,
  limit: AI_DEFAULT_MONTHLY_LIMIT,
  remaining: AI_DEFAULT_MONTHLY_LIMIT,
};

/**
 * Manages AI Assistant consent, monthly quota, Q&A chat, receipt OCR,
 * and hybrid zero-cost-first transaction categorization.
 */
export function useAiAssistant({ session, cloudConfig }) {
  const [hasConsent, setHasConsent] = useState(loadAiConsent);
  const [categoryCache, setCategoryCache] = useState(loadAiCategoryCache);
  const [quota, setQuota] = useState(DEFAULT_QUOTA);
  const [chatMessages, setChatMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const isCloudReady = canUseCloudAi(session, cloudConfig);
  const activeUid = session?.uid || '';

  useEffect(() => {
    setChatMessages([]);
    setError('');
    setQuota(DEFAULT_QUOTA);
    setHasConsent(loadAiConsent());
    setCategoryCache(loadAiCategoryCache());
  }, [activeUid]);

  const acceptConsent = useCallback(() => {
    saveAiConsent(true);
    setHasConsent(true);
  }, []);

  const revokeConsent = useCallback(() => {
    saveAiConsent(false);
    setHasConsent(false);
    setChatMessages([]);
  }, []);

  const clearChat = useCallback(() => {
    setChatMessages([]);
    setError('');
  }, []);

  const refreshQuota = useCallback(async () => {
    if (!isCloudReady) return null;
    try {
      const response = await invokeAiAssistant({
        action: 'quota',
        session,
        cloudConfig,
      });
      if (response?.quota) {
        setQuota((previous) => {
          const next = response.quota;
          if (
            previous.used === next.used &&
            previous.limit === next.limit &&
            previous.remaining === next.remaining
          ) {
            return previous;
          }
          return next;
        });
      }
      return response?.quota || null;
    } catch {
      return null;
    }
  }, [isCloudReady, session, cloudConfig]);

  const askQuestion = useCallback(
    async ({ question, financialContext, transactions = [] }) => {
      const cleanQuestion = sanitizeTextForAi(question).slice(0, 500);
      if (!cleanQuestion) return null;

      const enrichedContext = enrichContextForQuestion(
        financialContext,
        transactions,
        cleanQuestion
      );
      const recentHistory = chatMessages.slice(-4).map((msg) => ({
        role: msg.role,
        text: sanitizeTextForAi(msg.text).slice(0, 400),
      }));

      setError('');
      setIsLoading(true);
      setChatMessages((previous) => [
        ...previous,
        { id: `u_${Date.now()}`, role: 'user', text: cleanQuestion },
      ]);

      try {
        const response = await invokeAiAssistant({
          action: 'chat',
          payload: {
            question: cleanQuestion,
            context: enrichedContext,
            history: recentHistory,
          },
          session,
          cloudConfig,
        });

        if (response?.quota) {
          setQuota(response.quota);
        }

        const answerText = String(response?.data?.answer || '').trim();
        if (answerText) {
          setChatMessages((previous) => [
            ...previous,
            { id: `a_${Date.now()}`, role: 'assistant', text: answerText },
          ]);
        }
        return answerText;
      } catch (err) {
        if (err?.message) {
          setError(err.message);
        }
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [chatMessages, session, cloudConfig]
  );

  const parseReceiptImage = useCallback(
    async ({ file, validCategories }) => {
      setError('');
      setIsLoading(true);
      try {
        const compressed = await compressReceiptImageToBase64(file);
        const categoryLabels = extractCategoryLabels(validCategories);
        const response = await invokeAiAssistant({
          action: 'parse_receipt',
          payload: {
            imageBase64: compressed.base64,
            mimeType: compressed.mimeType,
            categories: categoryLabels,
          },
          session,
          cloudConfig,
        });

        if (response?.quota) {
          setQuota(response.quota);
        }

        const normalizedDraft = normalizeReceiptExtraction(
          response?.data?.receipt,
          categoryLabels
        );
        if (!normalizedDraft) {
          throw new Error('Não foi possível extrair valor e descrição desse recibo.');
        }

        return {
          draft: normalizedDraft,
          previewUrl: compressed.previewUrl,
        };
      } catch (err) {
        const message = err?.message || 'Erro ao analisar recibo.';
        setError(message);
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [session, cloudConfig]
  );

  const runHybridCategorization = useCallback(
    async ({ transactions, rules, validCategories }) => {
      setError('');
      const plan = planHybridCategorization(
        transactions,
        rules,
        categoryCache,
        AI_MAX_BATCH_SIZE
      );

      if (plan.totalUncategorized === 0) {
        return {
          totalUncategorized: 0,
          localCount: 0,
          aiCount: 0,
          updates: [],
          suggestedRules: [],
        };
      }

      if (plan.pendingDescriptions.length === 0) {
        return {
          totalUncategorized: plan.totalUncategorized,
          localCount: plan.resolvedLocally.length,
          aiCount: 0,
          updates: plan.resolvedLocally,
          suggestedRules: [],
        };
      }

      setIsLoading(true);
      try {
        const categoryLabels = extractCategoryLabels(validCategories);
        const response = await invokeAiAssistant({
          action: 'categorize_batch',
          payload: {
            descriptions: plan.pendingDescriptions,
            categories: categoryLabels,
          },
          session,
          cloudConfig,
        });

        if (response?.quota) {
          setQuota(response.quota);
        }

        const merged = mergeAiCategorizationResults({
          pendingTransactions: plan.pendingTransactions,
          aiMappings: response?.data?.mappings || [],
          validCategories: categoryLabels,
        });

        if (Object.keys(merged.newCacheEntries).length > 0) {
          const nextCache = saveAiCategoryCache({
            ...categoryCache,
            ...merged.newCacheEntries,
          });
          setCategoryCache(nextCache);
        }

        return {
          totalUncategorized: plan.totalUncategorized,
          localCount: plan.resolvedLocally.length,
          aiCount: merged.updates.length,
          updates: [...plan.resolvedLocally, ...merged.updates],
          suggestedRules: merged.suggestedRules,
        };
      } catch (err) {
        const message = err?.message || 'Erro ao categorizar lançamentos.';
        setError(message);
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [categoryCache, session, cloudConfig]
  );

  return {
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
  };
}

function extractCategoryLabels(validCategories) {
  if (!Array.isArray(validCategories)) return [];
  const labels = [];
  for (const item of validCategories) {
    if (typeof item === 'string' && item.trim()) {
      labels.push(item.trim());
      continue;
    }
    if (item && typeof item.id === 'string' && item.id.trim()) {
      labels.push(item.id.trim());
    }
  }
  return labels;
}
