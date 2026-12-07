import { describe, it, expect } from 'vitest';
import {
  applyCategorizationRules,
  doesRuleMatchDescription,
  findRuleRecategorizations,
  normalizeCategorizationRule,
  sortCategorizationRules,
} from '../categorizationRules';
import { buildImportPreviewRows } from '../statementImport';
import {
  buildMonthlyReportCsv,
  buildMonthlyReportSnapshot,
} from '../monthlyReport';
import { detectRecurringSuggestions } from '../recurrenceDetection';
import { escapeCsvField } from '../../services/transferService';

describe('Wave 5 — Automatic categorization rules', () => {
  it('normalizes rules from snake_case Supabase rows and clamps priority', () => {
    const normalized = normalizeCategorizationRule({
      id: 'rule-1',
      pattern: '  UBER  ',
      match_type: 'starts_with',
      category: 'Transporte',
      priority: 0,
      is_active: false,
      created_at: '2026-12-01T10:00:00Z',
    });

    expect(normalized).toEqual({
      id: 'rule-1',
      pattern: 'UBER',
      matchType: 'starts_with',
      category: 'Transporte',
      priority: 1,
      isActive: false,
      createdAt: '2026-12-01T10:00:00Z',
    });
  });

  it('matches contains, starts_with, and exact case-insensitively and accent-insensitively', () => {
    const containsRule = normalizeCategorizationRule({
      pattern: 'pao de acucar',
      matchType: 'contains',
      category: 'Mercado',
    });
    const startsWithRule = normalizeCategorizationRule({
      pattern: 'UBER',
      matchType: 'starts_with',
      category: 'Transporte',
    });
    const exactRule = normalizeCategorizationRule({
      pattern: 'Salário',
      matchType: 'exact',
      category: 'Renda',
    });

    expect(
      doesRuleMatchDescription(containsRule, 'Supermercado Pão de Açúcar')
    ).toBe(true);
    expect(doesRuleMatchDescription(startsWithRule, 'UBER *TRIP')).toBe(true);
    expect(doesRuleMatchDescription(startsWithRule, '99 *UBER')).toBe(false);
    expect(doesRuleMatchDescription(exactRule, 'salario')).toBe(true);
    expect(doesRuleMatchDescription(exactRule, 'Salário Mensal')).toBe(false);
  });

  it('respects priority order and ignores inactive rules', () => {
    const rules = [
      normalizeCategorizationRule({
        id: 'r-low',
        pattern: 'UBER',
        category: 'Transporte',
        priority: 50,
        isActive: true,
      }),
      normalizeCategorizationRule({
        id: 'r-high',
        pattern: 'UBER EATS',
        category: 'Alimentação',
        priority: 10,
        isActive: true,
      }),
      normalizeCategorizationRule({
        id: 'r-inactive',
        pattern: 'UBER EATS',
        category: 'Lazer',
        priority: 1,
        isActive: false,
      }),
    ];

    expect(sortCategorizationRules(rules).map((r) => r.id)).toEqual([
      'r-inactive',
      'r-high',
      'r-low',
    ]);
    expect(applyCategorizationRules('UBER EATS *PEDIDO', rules)).toBe(
      'Alimentação'
    );
    expect(applyCategorizationRules('UBER *TRIP', rules)).toBe('Transporte');
    expect(applyCategorizationRules('Padaria Central', rules, 'Outros')).toBe(
      'Outros'
    );
  });

  it('applies rules during spreadsheet import when category is missing or Outros', () => {
    const rules = [
      normalizeCategorizationRule({
        id: 'r1',
        pattern: 'UBER',
        category: 'Transporte',
        priority: 10,
      }),
      normalizeCategorizationRule({
        id: 'r2',
        pattern: 'IFOOD',
        category: 'Alimentação',
        priority: 20,
      }),
    ];

    const preview = buildImportPreviewRows({
      rows: [
        ['2026-12-01', 'UBER *TRIP', -25.5, ''],
        ['2026-12-02', 'IFOOD *RESTAURANTE', -48.0, 'Outros'],
        ['2026-12-03', 'IFOOD *MERCADO', -90.0, 'Mercado'],
      ],
      mapping: {
        dateIndex: 0,
        descriptionIndex: 1,
        amountIndex: 2,
        typeIndex: -1,
        categoryIndex: 3,
        accountIndex: -1,
        signMode: 'signed',
      },
      categorizationRules: rules,
    });

    expect(preview.validCount).toBe(3);
    expect(preview.rows[0].transactionDraft.category).toBe('Transporte');
    expect(preview.rows[1].transactionDraft.category).toBe('Alimentação');
    expect(preview.rows[2].transactionDraft.category).toBe('Mercado');
  });

  it('finds only uncategorized (Outros or empty) transactions for batch recategorization', () => {
    const rules = [
      normalizeCategorizationRule({
        id: 'r1',
        pattern: 'UBER',
        category: 'Transporte',
        priority: 10,
      }),
    ];

    const updates = findRuleRecategorizations(
      [
        { id: 't1', description: 'UBER *TRIP', category: 'Outros' },
        { id: 't2', description: 'UBER *CORP', category: 'Trabalho' },
        { id: 't3', description: 'UBER *VIAGEM', category: '' },
        { id: 't4', description: 'Padaria', category: 'Outros' },
      ],
      rules
    );

    expect(updates).toEqual([
      { id: 't1', category: 'Transporte' },
      { id: 't3', category: 'Transporte' },
    ]);
  });
});

describe('Wave 5 — Exportable monthly report', () => {
  it('builds monthly report snapshot and neutralizes CSV injection in exported CSV', () => {
    const snapshot = buildMonthlyReportSnapshot({
      selectedMonth: '2026-11',
      surplusSummary: {
        totalExpectedIncome: 5200,
        totalPayableBills: 1800,
        totalActiveSubscriptions: 180.8,
        totalDebtInstallments: 200,
        unlinkedExpenses: 245.9,
        unlinkedIncomes: 0,
        projectedSurplus: 2773.3,
      },
      plannedVsActual: [
        { category: '=HYPERLINK("x")', planned: 100, actual: 150 },
      ],
      counterpartyBalances: {
        byCounterparty: [
          {
            counterparty: { id: 'cp-1', name: '+João' },
            totalOwe: 400,
            totalOwed: 50,
            netBalance: -350,
          },
        ],
      },
      goalsSummary: {
        totalSaved: 3000,
        totalTarget: 10000,
        totalMonthlyPlanned: 500,
        items: [
          {
            id: 'g-1',
            name: 'Reserva de Emergência',
            kind: 'reserve',
            currentAmount: 3000,
            targetAmount: 10000,
            monthlyContribution: 500,
            progressPercent: 30,
          },
        ],
      },
      ledgerMetrics: {
        totalIncome: 5200,
        totalExpense: 2045.9,
        netBalance: 3154.1,
        count: 4,
      },
    });

    expect(snapshot.monthLabel).toBe('Novembro 2026');
    expect(snapshot.surplus.surplusAfterGoals).toBe(2273.3);
    expect(snapshot.categories[0].variance).toBe(50);

    const csv = buildMonthlyReportCsv(snapshot, escapeCsvField);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(`"'+João"`);
    expect(csv).toContain('"Reserva de Emergência"');
  });
});

describe('Wave 5 — Smart recurrence detection', () => {
  it('detects repeated monthly transactions and skips already-existing bills/incomes', () => {
    const suggestions = detectRecurringSuggestions({
      selectedMonth: '2026-12',
      payableBills: [{ id: 'b1', name: 'Aluguel' }],
      expectedIncomes: [],
      transactions: [
        {
          id: '1',
          type: 'expense',
          description: 'Internet Fibra',
          amount: 119.9,
          occurredDate: '2026-10-15',
          category: 'Moradia',
          accountName: 'Nubank',
        },
        {
          id: '2',
          type: 'expense',
          description: 'Internet Fibra',
          amount: 119.9,
          occurredDate: '2026-11-15',
          category: 'Moradia',
          accountName: 'Nubank',
        },
        {
          id: '3',
          type: 'expense',
          description: 'Aluguel',
          amount: 1800,
          occurredDate: '2026-10-10',
        },
        {
          id: '4',
          type: 'expense',
          description: 'Aluguel',
          amount: 1800,
          occurredDate: '2026-11-10',
        },
        {
          id: '5',
          type: 'income',
          description: 'Salário',
          amount: 5200,
          occurredDate: '2026-10-05',
        },
        {
          id: '6',
          type: 'income',
          description: 'Salário',
          amount: 5200,
          occurredDate: '2026-11-05',
        },
      ],
    });

    expect(suggestions).toHaveLength(2);
    expect(suggestions[0].description).toBe('Internet Fibra');
    expect(suggestions[0].dueDate).toBe('2026-12-15');
    expect(suggestions[1].description).toBe('Salário');
    expect(suggestions[1].type).toBe('income');
    expect(suggestions[1].dueDate).toBe('2026-12-05');

    const afterDismiss = detectRecurringSuggestions({
      selectedMonth: '2026-12',
      payableBills: [{ id: 'b1', name: 'Aluguel' }],
      expectedIncomes: [],
      dismissedIds: [suggestions[0].id],
      transactions: [
        {
          id: '1',
          type: 'expense',
          description: 'Internet Fibra',
          amount: 119.9,
          occurredDate: '2026-10-15',
        },
        {
          id: '2',
          type: 'expense',
          description: 'Internet Fibra',
          amount: 119.9,
          occurredDate: '2026-11-15',
        },
        {
          id: '5',
          type: 'income',
          description: 'Salário',
          amount: 5200,
          occurredDate: '2026-10-05',
        },
        {
          id: '6',
          type: 'income',
          description: 'Salário',
          amount: 5200,
          occurredDate: '2026-11-05',
        },
      ],
    });
    expect(afterDismiss).toHaveLength(1);
    expect(afterDismiss[0].description).toBe('Salário');
  });

  it('ignores single-month repeats, volatile amounts (>25%), and already-linked transactions', () => {
    const suggestions = detectRecurringSuggestions({
      selectedMonth: '2026-12',
      payableBills: [],
      expectedIncomes: [],
      transactions: [
        {
          id: 'single-1',
          type: 'expense',
          description: 'Padaria',
          amount: 20,
          occurredDate: '2026-11-02',
        },
        {
          id: 'single-2',
          type: 'expense',
          description: 'Padaria',
          amount: 20,
          occurredDate: '2026-11-18',
        },
        {
          id: 'volatile-1',
          type: 'expense',
          description: 'Mercado',
          amount: 100,
          occurredDate: '2026-10-05',
        },
        {
          id: 'volatile-2',
          type: 'expense',
          description: 'Mercado',
          amount: 250,
          occurredDate: '2026-11-05',
        },
        {
          id: 'linked-1',
          type: 'expense',
          description: 'Academia',
          amount: 99,
          occurredDate: '2026-10-08',
          payableBillId: 'bill-1',
        },
        {
          id: 'linked-2',
          type: 'expense',
          description: 'Academia',
          amount: 99,
          occurredDate: '2026-11-08',
          payableBillId: 'bill-2',
        },
      ],
    });

    expect(suggestions).toEqual([]);
  });
});
