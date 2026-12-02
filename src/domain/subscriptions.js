import { CATEGORY_META } from './constants';
import { formatMonthLabel } from './formatters';

/**
 * Retorna uma data ISO (YYYY-MM-DD) deslocada em `daysOffset` a partir de hoje.
 * @param {number} daysOffset
 * @returns {string}
 */
export function getOffsetDate(daysOffset) {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return toIsoDate(date);
}

/**
 * Converte um objeto Date local para string ISO (YYYY-MM-DD).
 * @param {Date} date
 * @returns {string}
 */
export function toIsoDate(date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Calcula a diferença em dias inteiros entre hoje (00:00) e a data alvo.
 * @param {string} targetDateStr - Data no formato YYYY-MM-DD
 * @returns {number}
 */
export function getDaysUntil(targetDateStr) {
  if (!targetDateStr) return 999;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [yyyy, mm, dd] = targetDateStr.split('-').map(Number);
  const target = new Date(yyyy, mm - 1, dd);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Avança a data de cobrança em 1 ciclo (+1 mês ou +1 ano),
 * tratando corretamente meses com menos dias (ex: 31 jan -> 28 fev).
 * @param {string} dateStr
 * @param {'monthly' | 'annual'} cycle
 * @returns {string}
 */
export function advanceBillingDate(dateStr, cycle) {
  const [yyyy, mm, dd] = (dateStr || getOffsetDate(0)).split('-').map(Number);
  const next = new Date(yyyy, mm - 1, dd);

  if (cycle === 'annual') {
    next.setFullYear(next.getFullYear() + 1);
  } else {
    const targetMonth = next.getMonth() + 1;
    next.setMonth(targetMonth);
    if (next.getMonth() !== targetMonth % 12) {
      next.setDate(0);
    }
  }

  return toIsoDate(next);
}

/**
 * Normaliza qualquer objeto vindo do localStorage ou de um backup JSON
 * para o contrato oficial de assinatura do PulseFi.
 * @param {Record<string, unknown>} raw
 */
export function normalizeSubscription(raw) {
  return {
    id: raw.id || `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: String(raw.name || '').trim(),
    price: Number(raw.price ?? raw.amount ?? 0),
    currency: raw.currency === 'USD' ? 'USD' : 'BRL',
    cycle: raw.cycle === 'annual' || raw.cycle === 'Anual' ? 'annual' : 'monthly',
    category: CATEGORY_META[raw.category] ? raw.category : 'Outros',
    workspace: raw.workspace === 'Trabalho' ? 'Trabalho' : 'Pessoal',
    cardMeta: raw.cardMeta || 'Mastercard •• 4242',
    dueDate: raw.dueDate || raw.nextBillingDate || getOffsetDate(7),
  };
}

/**
 * Converte um valor (BRL ou USD) para BRL usando a cotação informada.
 * @param {number} price
 * @param {'BRL' | 'USD'} currency
 * @param {number} usdRate
 * @returns {number}
 */
export function convertToBRL(price, currency, usdRate) {
  const numeric = parseFloat(price) || 0;
  return currency === 'USD' ? numeric * usdRate : numeric;
}

/**
 * Retorna o custo mensal equivalente em BRL (planos anuais divididos por 12).
 * @param {{ price: number, currency: 'BRL' | 'USD', cycle: 'monthly' | 'annual' }} sub
 * @param {number} usdRate
 * @returns {number}
 */
export function getMonthlyEquivalentBRL(sub, usdRate) {
  const brlPrice = convertToBRL(sub.price, sub.currency, usdRate);
  return sub.cycle === 'annual' ? brlPrice / 12 : brlPrice;
}

/**
 * Calcula KPIs financeiros consolidados para uma lista de assinaturas.
 * @param {Array} subscriptions
 * @param {number} usdRate
 */
export function calculateFinancialMetrics(subscriptions, usdRate) {
  let monthlyTotal = 0;
  let usdCount = 0;

  for (const sub of subscriptions) {
    if (sub.currency === 'USD') usdCount += 1;
    monthlyTotal += getMonthlyEquivalentBRL(sub, usdRate);
  }

  const count = subscriptions.length;
  const upcoming = subscriptions
    .map((sub) => ({
      ...sub,
      daysDiff: getDaysUntil(sub.dueDate),
      brlPrice: convertToBRL(sub.price, sub.currency, usdRate),
    }))
    .filter((sub) => sub.daysDiff >= 0 && sub.daysDiff <= 7)
    .sort((a, b) => a.daysDiff - b.daysDiff);

  return {
    monthlyTotal,
    annualTotal: monthlyTotal * 12,
    average: count > 0 ? monthlyTotal / count : 0,
    count,
    usdCount,
    upcoming,
  };
}

/**
 * Agrupa o gasto mensal equivalente em BRL por categoria para o gráfico Donut.
 * @param {Array} subscriptions
 * @param {number} monthlyTotal
 * @param {number} usdRate
 */
export function calculateCategoryBreakdown(subscriptions, monthlyTotal, usdRate) {
  if (monthlyTotal <= 0 || subscriptions.length === 0) return [];

  const totals = {};
  for (const sub of subscriptions) {
    const category = sub.category || 'Outros';
    totals[category] = (totals[category] || 0) + getMonthlyEquivalentBRL(sub, usdRate);
  }

  return Object.entries(totals)
    .sort(([, a], [, b]) => b - a)
    .map(([name, amount]) => ({
      name,
      value: Number(amount.toFixed(2)),
      percent: Math.round((amount / monthlyTotal) * 100),
      color: (CATEGORY_META[name] || CATEGORY_META['Outros']).color,
    }));
}

/**
 * Filtra e ordena assinaturas por categoria, termo de busca e vencimento mais próximo.
 */
export function filterAndSortSubscriptions(subscriptions, { category, query }) {
  const normalizedQuery = query.toLowerCase().trim();

  return subscriptions
    .filter((sub) => {
      const matchesCategory = category === 'ALL' || sub.category === category;
      if (!matchesCategory) return false;
      if (!normalizedQuery) return true;

      return (
        sub.name.toLowerCase().includes(normalizedQuery) ||
        sub.category.toLowerCase().includes(normalizedQuery) ||
        sub.workspace.toLowerCase().includes(normalizedQuery) ||
        (sub.cardMeta && sub.cardMeta.toLowerCase().includes(normalizedQuery))
      );
    })
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
}

/**
 * Projeta o fluxo de caixa dos próximos 12 meses separando recorrências mensais
 * dos picos de renovações anuais (no mês efetivo da cobrança).
 * @param {Array} subscriptions
 * @param {number} usdRate
 * @param {Date} [referenceDate=new Date()]
 */
export function calculateAnnualCashflowProjection(
  subscriptions,
  usdRate,
  referenceDate = new Date()
) {
  const startYear = referenceDate.getFullYear();
  const startMonth = referenceDate.getMonth();

  const months = Array.from({ length: 12 }, (_, offset) => {
    const date = new Date(startYear, startMonth + offset, 1);
    const { short, full } = formatMonthLabel(
      date.getFullYear(),
      date.getMonth(),
      startYear
    );
    return {
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      label: short,
      fullLabel: full,
      monthlyRecurring: 0,
      annualRenewals: 0,
      total: 0,
      renewalNames: [],
      isPeak: false,
    };
  });

  for (const sub of subscriptions) {
    const brlPrice = convertToBRL(sub.price, sub.currency, usdRate);

    if (sub.cycle === 'monthly') {
      for (const month of months) {
        month.monthlyRecurring += brlPrice;
      }
      continue;
    }

    // Assinatura anual: aloca o valor cheio no mês correspondente à próxima cobrança
    let targetIndex = 0;
    if (sub.dueDate) {
      const [dueYear, dueMonth] = sub.dueDate.split('-').map(Number);
      const diffMonths = (dueYear - startYear) * 12 + (dueMonth - 1 - startMonth);
      if (diffMonths >= 0 && diffMonths < 12) {
        targetIndex = diffMonths;
      } else if (diffMonths >= 12) {
        targetIndex = (((dueMonth - 1 - startMonth) % 12) + 12) % 12;
      }
    }

    months[targetIndex].annualRenewals += brlPrice;
    months[targetIndex].renewalNames.push(sub.name);
  }

  let highestTotal = 0;
  for (const month of months) {
    month.monthlyRecurring = Number(month.monthlyRecurring.toFixed(2));
    month.annualRenewals = Number(month.annualRenewals.toFixed(2));
    month.total = Number((month.monthlyRecurring + month.annualRenewals).toFixed(2));
    if (month.total > highestTotal) {
      highestTotal = month.total;
    }
  }

  let peakMonth = null;
  for (const month of months) {
    if (month.annualRenewals > 0 && month.total === highestTotal) {
      month.isPeak = true;
      if (!peakMonth) peakMonth = month;
    }
  }

  return {
    months,
    highestTotal,
    peakMonth,
  };
}

/**
 * Calcula o status de uso do orçamento mensal definido pelo usuário.
 * @param {number} monthlyTotal
 * @param {number | null} monthlyBudget
 */
export function calculateBudgetStatus(monthlyTotal, monthlyBudget) {
  if (!monthlyBudget || monthlyBudget <= 0) {
    return {
      isConfigured: false,
      percent: 0,
      remaining: 0,
      isOverBudget: false,
      isNearLimit: false,
    };
  }

  const percent = (monthlyTotal / monthlyBudget) * 100;
  const remaining = monthlyBudget - monthlyTotal;

  return {
    isConfigured: true,
    percent: Math.round(percent),
    barPercent: Math.min(100, Math.round(percent)),
    remaining,
    isOverBudget: remaining < 0,
    isNearLimit: remaining >= 0 && percent >= 80,
  };
}

