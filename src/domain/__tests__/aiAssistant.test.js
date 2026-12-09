import { describe, it, expect } from 'vitest';
import {
  buildCompactFinancialContext,
  buildMonthlyHistorySummary,
  enrichContextForQuestion,
  extractMentionedMonthKey,
  mergeAiCategorizationResults,
  normalizeAiCacheKey,
  normalizeReceiptExtraction,
  planHybridCategorization,
  sanitizeTextForAi,
} from '../aiAssistant';

describe('Wave 10 AI Assistant Domain', () => {
  it('masks CPF, CNPJ, card/account numbers, and email addresses for privacy', () => {
    const raw =
      'PIX para 123.456.789-01 ou 12.345.678/0001-99 cartão 4532123456789012 contato@teste.com.br';
    const masked = sanitizeTextForAi(raw);

    expect(masked).not.toContain('123.456.789-01');
    expect(masked).not.toContain('12.345.678/0001-99');
    expect(masked).not.toContain('4532123456789012');
    expect(masked).not.toContain('contato@teste.com.br');
    expect(masked).toContain('[PROTEGIDO]');
  });

  it('resolves rules, heuristics, and local cache at zero cost before batching to AI', () => {
    const transactions = [
      { id: '1', description: 'Padaria Pão Quente', category: 'Outros' },
      { id: '2', description: 'UBER *TRIP', category: 'Outros' },
      { id: '3', description: 'Loja XPTO Alpha', category: 'Outros' },
      { id: '4', description: 'Café Especial 123', category: 'Outros' },
      { id: '5', description: 'Café Especial 123', category: '' },
      { id: '6', description: 'Já Categorizado', category: 'Mercado' },
    ];
    const rules = [
      {
        id: 'r1',
        pattern: 'padaria',
        matchType: 'contains',
        category: 'Alimentação',
        priority: 1,
        isActive: true,
      },
    ];
    const cache = {
      [normalizeAiCacheKey('Loja XPTO Alpha')]: 'Lazer',
    };

    const plan = planHybridCategorization(transactions, rules, cache, 40);

    expect(plan.totalUncategorized).toBe(5);
    expect(plan.resolvedLocally).toHaveLength(3);
    expect(plan.resolvedLocally.map((item) => item.source)).toEqual([
      'rule',
      'heuristic',
      'cache',
    ]);
    expect(plan.pendingTransactions).toHaveLength(2);
    expect(plan.pendingDescriptions).toEqual(['Café Especial 123']);
  });

  it('merges valid AI mappings and produces deduplicated rule suggestions', () => {
    const pendingTransactions = [
      { id: '4', description: 'Café Especial 123', category: 'Outros' },
      { id: '5', description: 'Café Especial 123', category: '' },
      { id: '7', description: 'Estabelecimento Desconhecido', category: 'Outros' },
    ];
    const aiMappings = [
      {
        description: 'Café Especial 123',
        category: 'Alimentação',
        suggestedPattern: 'café especial',
      },
      {
        description: 'Estabelecimento Desconhecido',
        category: 'CategoriaInventada',
        suggestedPattern: 'x',
      },
    ];

    const merged = mergeAiCategorizationResults({
      pendingTransactions,
      aiMappings,
      validCategories: ['Alimentação', 'Mercado', 'Transporte', 'Outros'],
    });

    expect(merged.updates).toHaveLength(2);
    expect(merged.updates[0].category).toBe('Alimentação');
    expect(merged.newCacheEntries[normalizeAiCacheKey('Café Especial 123')]).toBe(
      'Alimentação'
    );
    expect(merged.suggestedRules).toHaveLength(1);
    expect(merged.suggestedRules[0].pattern).toBe('café especial');
  });

  it('builds compact PII-free financial context summary for chat', () => {
    const context = buildCompactFinancialContext({
      selectedMonth: '2026-12',
      transactions: [
        {
          id: 't1',
          type: 'income',
          description: 'Salário',
          amount: 5000,
          occurredDate: '2026-12-05',
          category: 'Renda',
        },
        {
          id: 't2',
          type: 'expense',
          description: 'Mercado',
          amount: 1200,
          occurredDate: '2026-12-06',
          category: 'Mercado',
        },
      ],
      subscriptions: [
        {
          id: 's1',
          name: 'Netflix',
          price: 55.9,
          currency: 'BRL',
          billingCycle: 'monthly',
          status: 'active',
        },
      ],
      payableBills: [
        { id: 'b1', amount: 800, dueDate: '2026-12-15', status: 'pending' },
      ],
      expectedIncomes: [{ id: 'i1', amount: 5000, expectedDate: '2026-12-05' }],
      debtInstallments: [{ id: 'd1', amount: 300, status: 'pending' }],
      savingsGoals: [
        { id: 'g1', currentAmount: 2000, targetAmount: 10000, monthlyContribution: 500 },
      ],
      investments: [{ id: 'inv1', currentValue: 15000, investedAmount: 12000 }],
      usdRate: 5.8,
    });

    expect(context.selectedMonth).toBe('2026-12');
    expect(context.ledger.totalIncome).toBe(5000);
    expect(context.ledger.totalExpense).toBe(1200);
    expect(context.subscriptions.activeCount).toBe(1);
    expect(context.cashflow.pendingBillsTotal).toBe(800);
    expect(context.debts.remainingAmount).toBe(300);
    expect(context.goals.totalSaved).toBe(2000);
    expect(context.investments.totalCurrentValue).toBe(15000);
  });

  it('validates and normalizes AI receipt extraction', () => {
    const valid = normalizeReceiptExtraction(
      {
        type: 'expense',
        description: 'Supermercado Extra',
        amount: 148.75,
        occurredDate: '2026-12-07',
        category: 'Mercado',
      },
      ['Alimentação', 'Mercado', 'Outros'],
      '2026-12-08'
    );

    expect(valid).toEqual({
      type: 'expense',
      description: 'Supermercado Extra',
      amount: 148.75,
      occurredDate: '2026-12-07',
      category: 'Mercado',
      accountName: 'Conta Principal',
      notes: 'Lançado via leitura de recibo (IA)',
    });

    const invalid = normalizeReceiptExtraction(
      { description: 'Nada', amount: 0 },
      ['Outros'],
      '2026-12-08'
    );
    expect(invalid).toBeNull();
  });

  it('extracts mentioned month keys and enriches context with multi-month history', () => {
    expect(extractMentionedMonthKey('e em novembro?', '2026-12')).toBe('2026-11');
    expect(extractMentionedMonthKey('quanto gastei mês passado?', '2026-01')).toBe('2025-12');
    expect(extractMentionedMonthKey('resumo de março de 2025', '2026-12')).toBe('2025-03');
    expect(extractMentionedMonthKey('gastos de 08/2026', '2026-12')).toBe('2026-08');
    expect(extractMentionedMonthKey('como está meu orçamento?', '2026-12')).toBeNull();

    const transactions = [
      { id: '1', type: 'expense', description: 'Aluguel', amount: 1200, occurredDate: '2026-12-05', category: 'Moradia' },
      { id: '2', type: 'expense', description: 'Mercado', amount: 650, occurredDate: '2026-11-10', category: 'Mercado' },
      { id: '3', type: 'income', description: 'Salário', amount: 4000, occurredDate: '2026-11-05', category: 'Renda' },
    ];

    const history = buildMonthlyHistorySummary(transactions, 12);
    expect(history).toHaveLength(2);
    expect(history[0].month).toBe('2026-12');
    expect(history[1].month).toBe('2026-11');
    expect(history[1].expense).toBe(650);

    const base = buildCompactFinancialContext({
      selectedMonth: '2026-12',
      transactions,
    });
    expect(base.monthlyHistory).toHaveLength(2);

    const enriched = enrichContextForQuestion(base, transactions, 'e em novembro?');
    expect(enriched.mentionedMonthLedger.month).toBe('2026-11');
    expect(enriched.mentionedMonthLedger.totalExpense).toBe(650);
    expect(enriched.mentionedMonthLedger.totalIncome).toBe(4000);
  });
});
