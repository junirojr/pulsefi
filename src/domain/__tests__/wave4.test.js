import { describe, it, expect } from 'vitest';
import {
  buildImportPreviewRows,
  computeImportHash,
  detectColumnMapping,
  parseCsvText,
  parseFlexibleAmount,
  parseFlexibleDate,
} from '../statementImport';
import {
  calculateGoalProjection,
  calculateGoalsSummary,
  normalizeSavingsGoal,
} from '../savingsGoals';
import { normalizeTransaction } from '../ledger';

describe('Wave 4 — Statement Import (CSV/XLSX) & Deduplication', () => {
  it('parses Brazilian semicolon CSV with BOM, quotes, and detects columns automatically', () => {
    const csv =
      '\uFEFFData;Descrição;Valor;Categoria\r\n' +
      '05/05/2026;"Supermercado, Bairro";"-150,75";Alimentação\r\n' +
      '06/05/2026;Salário;"5.000,00";Outros\r\n';

    const parsed = parseCsvText(csv);
    expect(parsed.delimiter).toBe(';');
    expect(parsed.headers).toEqual(['Data', 'Descrição', 'Valor', 'Categoria']);
    expect(parsed.rows).toHaveLength(2);

    const mapping = detectColumnMapping(parsed.headers);
    expect(mapping.dateIndex).toBe(0);
    expect(mapping.descriptionIndex).toBe(1);
    expect(mapping.amountIndex).toBe(2);
    expect(mapping.categoryIndex).toBe(3);

    const preview = buildImportPreviewRows({
      rows: parsed.rows,
      mapping,
      existingTransactions: [],
      defaultAccountName: 'Nubank',
    });

    expect(preview.validCount).toBe(2);
    expect(preview.duplicateCount).toBe(0);
    expect(preview.invalidCount).toBe(0);
    expect(preview.rows[0].transactionDraft).toMatchObject({
      type: 'expense',
      description: 'Supermercado, Bairro',
      amount: 150.75,
      occurredDate: '2026-05-05',
      category: 'Alimentação',
      accountName: 'Nubank',
    });
    expect(preview.rows[1].transactionDraft.type).toBe('income');
    expect(preview.rows[1].transactionDraft.amount).toBe(5000);
  });

  it('deduplicates re-imported rows via import_hash while preserving two identical same-day entries within one file', () => {
    const csv =
      'Data,Descrição,Valor\n' +
      '2026-05-10,Café,-12.50\n' +
      '2026-05-10,Café,-12.50\n';

    const parsed = parseCsvText(csv);
    const mapping = detectColumnMapping(parsed.headers);

    const firstImport = buildImportPreviewRows({
      rows: parsed.rows,
      mapping,
      existingTransactions: [],
    });

    expect(firstImport.validCount).toBe(2);
    expect(firstImport.rows[0].transactionDraft.importHash).not.toBe(
      firstImport.rows[1].transactionDraft.importHash
    );

    const existing = firstImport.rows.map((row) =>
      normalizeTransaction(row.transactionDraft)
    );
    const secondImport = buildImportPreviewRows({
      rows: parsed.rows,
      mapping,
      existingTransactions: existing,
    });

    expect(secondImport.validCount).toBe(0);
    expect(secondImport.duplicateCount).toBe(2);
  });

  it('parses flexible dates, currency formats, and expenses_positive credit-card sign mode', () => {
    expect(parseFlexibleDate('15/05/2026')).toBe('2026-05-15');
    expect(parseFlexibleDate('2026-05-15T12:00:00Z')).toBe('2026-05-15');
    expect(parseFlexibleDate(new Date(2026, 4, 20))).toBe('2026-05-20');
    expect(parseFlexibleAmount('R$ -1.234,56')).toBe(-1234.56);
    expect(parseFlexibleAmount('(89,90)')).toBe(-89.9);
    expect(parseFlexibleAmount('1,234.56')).toBe(1234.56);

    const preview = buildImportPreviewRows({
      rows: [
        ['20/05/2026', 'Uber', '32,40'],
        ['', 'Sem data', '10,00'],
      ],
      mapping: {
        dateIndex: 0,
        descriptionIndex: 1,
        amountIndex: 2,
        typeIndex: -1,
        categoryIndex: -1,
        accountIndex: -1,
        signMode: 'expenses_positive',
      },
    });

    expect(preview.validCount).toBe(1);
    expect(preview.invalidCount).toBe(1);
    expect(preview.rows[0].transactionDraft.type).toBe('expense');
    expect(
      computeImportHash({
        occurredDate: '2026-05-20',
        description: 'Uber',
        amount: 32.4,
        type: 'expense',
      })
    ).toMatch(/^imp_[0-9a-f]{16}$/);
  });
});

describe('Wave 4 — Savings Goals & Emergency Reserve linked to Projected Surplus', () => {
  it('computes progress, months to goal, and surplus coverage accurately', () => {
    const reserve = normalizeSavingsGoal({
      id: 'goal-1',
      name: 'Reserva de Emergência',
      kind: 'reserve',
      target_amount: 12000,
      current_amount: 3000,
      monthly_contribution: 1500,
    });

    const projection = calculateGoalProjection(reserve, 2000);
    expect(projection.remainingAmount).toBe(9000);
    expect(projection.progressPercent).toBe(25);
    expect(projection.monthsToGoal).toBe(6);
    expect(projection.canAffordContribution).toBe(true);

    const summary = calculateGoalsSummary([reserve], 1000);
    expect(summary.totalSaved).toBe(3000);
    expect(summary.totalTarget).toBe(12000);
    expect(summary.totalMonthlyPlanned).toBe(1500);
    expect(summary.remainingSurplusAfterGoals).toBe(-500);
    expect(summary.canFundAllGoals).toBe(false);
  });
});
