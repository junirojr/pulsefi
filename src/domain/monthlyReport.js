import { parseMonthKey } from './monthlyCashflow';

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

/**
 * Builds a pure, serializable snapshot of the selected month for CSV or PDF/print export.
 */
export function buildMonthlyReportSnapshot({
  selectedMonth,
  surplusSummary,
  plannedVsActual = [],
  counterpartyBalances = [],
  goalsSummary,
  portfolioSummary,
  ledgerMetrics,
}) {
  const [year, monthNumber] = parseMonthKey(selectedMonth);
  const monthLabel = `${MONTH_NAMES[monthNumber - 1] || ''} ${year}`.trim();
  const projectedSurplus = Number(surplusSummary?.projectedSurplus || 0);
  const goalsContribution = Number(
    goalsSummary?.totalMonthlyPlanned ??
      goalsSummary?.totalMonthlyContribution ??
      0
  );
  const counterpartyList = resolveCounterpartyList(counterpartyBalances);

  return {
    monthKey: selectedMonth,
    monthLabel,
    surplus: {
      expectedIncome: Number(
        surplusSummary?.totalExpectedIncome ?? surplusSummary?.expectedIncome ?? 0
      ),
      fixedBills: Number(
        surplusSummary?.totalPayableBills ?? surplusSummary?.fixedBills ?? 0
      ),
      subscriptionsTotal: Number(
        surplusSummary?.totalActiveSubscriptions ??
          surplusSummary?.subscriptionsTotal ??
          0
      ),
      debtInstallmentsTotal: Number(
        surplusSummary?.totalDebtInstallments ??
          surplusSummary?.debtInstallmentsTotal ??
          0
      ),
      unlinkedExpenses: Number(surplusSummary?.unlinkedExpenses || 0),
      unlinkedIncomes: Number(surplusSummary?.unlinkedIncomes || 0),
      projectedSurplus,
      goalsPlannedContribution: goalsContribution,
      surplusAfterGoals: roundMoney(projectedSurplus - goalsContribution),
    },
    ledger: {
      totalIncome: Number(ledgerMetrics?.totalIncome || 0),
      totalExpense: Number(ledgerMetrics?.totalExpense || 0),
      netBalance: Number(ledgerMetrics?.netBalance || 0),
      count: Number(ledgerMetrics?.count || 0),
    },
    categories: resolveArray(plannedVsActual).map((item) => ({
      category: String(item.category || 'Outros'),
      planned: Number(item.planned || 0),
      actual: Number(item.actual || 0),
      variance: roundMoney(
        Number(item.actual || 0) - Number(item.planned || 0)
      ),
    })),
    debts: counterpartyList
      .filter(
        (entry) =>
          Math.abs(Number(entry.netBalance || 0)) > 0 ||
          Number(entry.totalOwe || 0) > 0 ||
          Number(entry.totalOwed || 0) > 0
      )
      .map((entry) => ({
        id: String(entry.counterparty?.id || entry.counterparty?.name || ''),
        name: String(entry.counterparty?.name || 'Pessoa'),
        totalOwe: Number(entry.totalOwe || 0),
        totalOwed: Number(entry.totalOwed || 0),
        netBalance: Number(entry.netBalance || 0),
      })),
    goals: {
      totalSaved: Number(goalsSummary?.totalSaved || 0),
      totalTarget: Number(goalsSummary?.totalTarget || 0),
      totalMonthlyContribution: goalsContribution,
      items: (goalsSummary?.items || []).map((goal) => ({
        id: String(goal.id || goal.name || ''),
        name: String(goal.name || 'Meta'),
        kind: resolveGoalKindLabel(goal.kind),
        currentAmount: Number(goal.currentAmount || 0),
        targetAmount: Number(goal.targetAmount || 0),
        monthlyContribution: Number(goal.monthlyContribution || 0),
        progressPct: Number(goal.progressPercent ?? goal.progressPct ?? 0),
      })),
    },
    investments: {
      totalCurrentValue: Number(portfolioSummary?.totalCurrentValue || 0),
      totalInvested: Number(portfolioSummary?.totalInvested || 0),
      totalReturnAmount: Number(portfolioSummary?.totalReturnAmount || 0),
      monthDeposits: Number(portfolioSummary?.monthDeposits || 0),
      monthDividends: Number(portfolioSummary?.monthDividends || 0),
    },
  };
}

/**
 * Formats the monthly report snapshot into a semicolon-separated CSV string
 * using escapeField to prevent CSV/Formula injection.
 */
export function buildMonthlyReportCsv(snapshot, escapeField) {
  const lines = [];

  lines.push(
    [
      escapeField('PulseFi — Relatório Mensal'),
      escapeField(snapshot.monthLabel),
    ].join(';')
  );
  lines.push('');

  lines.push([escapeField('Seção'), escapeField('Indicador'), escapeField('Valor (R$)')].join(';'));
  lines.push([escapeField('Sobra Prevista'), escapeField('Renda Prevista'), snapshot.surplus.expectedIncome.toFixed(2)].join(';'));
  lines.push([escapeField('Sobra Prevista'), escapeField('Contas Fixas'), snapshot.surplus.fixedBills.toFixed(2)].join(';'));
  lines.push([escapeField('Sobra Prevista'), escapeField('Assinaturas'), snapshot.surplus.subscriptionsTotal.toFixed(2)].join(';'));
  lines.push([escapeField('Sobra Prevista'), escapeField('Parcelas de Dívidas'), snapshot.surplus.debtInstallmentsTotal.toFixed(2)].join(';'));
  lines.push([escapeField('Sobra Prevista'), escapeField('Sobra Prevista'), snapshot.surplus.projectedSurplus.toFixed(2)].join(';'));
  lines.push([escapeField('Sobra Prevista'), escapeField('Aporte em Metas'), snapshot.surplus.goalsPlannedContribution.toFixed(2)].join(';'));
  lines.push([escapeField('Sobra Prevista'), escapeField('Sobra Após Metas'), snapshot.surplus.surplusAfterGoals.toFixed(2)].join(';'));
  lines.push([escapeField('Extrato'), escapeField('Entradas Realizadas'), snapshot.ledger.totalIncome.toFixed(2)].join(';'));
  lines.push([escapeField('Extrato'), escapeField('Saídas Realizadas'), snapshot.ledger.totalExpense.toFixed(2)].join(';'));
  lines.push([escapeField('Extrato'), escapeField('Saldo Realizado'), snapshot.ledger.netBalance.toFixed(2)].join(';'));
  if (snapshot.investments && snapshot.investments.totalCurrentValue > 0) {
    lines.push([escapeField('Investimentos'), escapeField('Patrimônio Atual'), snapshot.investments.totalCurrentValue.toFixed(2)].join(';'));
    lines.push([escapeField('Investimentos'), escapeField('Total Aportado'), snapshot.investments.totalInvested.toFixed(2)].join(';'));
    lines.push([escapeField('Investimentos'), escapeField('Rentabilidade'), snapshot.investments.totalReturnAmount.toFixed(2)].join(';'));
  }
  lines.push('');

  lines.push(
    [
      escapeField('Categoria'),
      escapeField('Previsto (R$)'),
      escapeField('Realizado (R$)'),
      escapeField('Diferença (R$)'),
    ].join(';')
  );
  for (const cat of snapshot.categories) {
    lines.push(
      [
        escapeField(cat.category),
        cat.planned.toFixed(2),
        cat.actual.toFixed(2),
        cat.variance.toFixed(2),
      ].join(';')
    );
  }
  lines.push('');

  lines.push(
    [
      escapeField('Contraparte (Dívidas)'),
      escapeField('Eu devo (R$)'),
      escapeField('Me devem (R$)'),
      escapeField('Saldo Líquido (R$)'),
    ].join(';')
  );
  for (const debt of snapshot.debts) {
    lines.push(
      [
        escapeField(debt.name),
        debt.totalOwe.toFixed(2),
        debt.totalOwed.toFixed(2),
        debt.netBalance.toFixed(2),
      ].join(';')
    );
  }
  lines.push('');

  lines.push(
    [
      escapeField('Meta / Reserva'),
      escapeField('Tipo'),
      escapeField('Guardado (R$)'),
      escapeField('Alvo (R$)'),
      escapeField('Progresso (%)'),
    ].join(';')
  );
  for (const goal of snapshot.goals.items) {
    lines.push(
      [
        escapeField(goal.name),
        escapeField(goal.kind),
        goal.currentAmount.toFixed(2),
        goal.targetAmount.toFixed(2),
        goal.progressPct.toFixed(1),
      ].join(';')
    );
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

function resolveGoalKindLabel(kind) {
  if (kind === 'reserve') return 'Reserva';
  return 'Meta';
}

function resolveCounterpartyList(counterpartyBalances) {
  if (Array.isArray(counterpartyBalances)) return counterpartyBalances;
  if (Array.isArray(counterpartyBalances?.byCounterparty)) {
    return counterpartyBalances.byCounterparty;
  }
  return [];
}

function resolveArray(value) {
  if (Array.isArray(value)) return value;
  return [];
}
