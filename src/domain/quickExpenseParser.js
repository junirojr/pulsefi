import { enrichStatementDescription } from './statementIntelligence';

/**
 * Pure PT-BR natural-language quick transaction parser.
 * Examples:
 * - "Uber 34,90 hoje" -> expense, R$ 34.90, Transporte, today
 * - "Mercado 185,50 ontem" -> expense, R$ 185.50, Mercado, yesterday
 * - "Salário +3000" -> income, R$ 3000.00, Renda, today
 * - "Almoço 42 15/12" -> expense, R$ 42.00, Alimentação, YYYY-12-15
 */
export function parseQuickExpenseText(
  rawText,
  referenceDateIso = new Date().toISOString().slice(0, 10)
) {
  const trimmed = String(rawText || '').trim();
  if (trimmed.length < 2) return null;

  const { occurredDate, textWithoutDate } = extractDateFromText(
    trimmed,
    referenceDateIso
  );

  const amountMatch = textWithoutDate.match(
    /(?:r\$\s*)?([+-])?\s*(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})|\d+(?:[.,]\d{1,2})?)/i
  );
  if (!amountMatch) return null;

  const signToken = amountMatch[1] || '';
  const amount = parseBrazilianNumber(amountMatch[2]);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const cleanedDescription = textWithoutDate
    .replace(amountMatch[0], ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);

  const description = cleanedDescription || 'Lançamento rápido';
  const type = resolveQuickTransactionType(signToken, description);
  const category = resolveQuickCategory(type, description);

  return {
    type,
    description,
    amount,
    occurredDate,
    category,
    accountName: 'Conta Principal',
    notes: 'Lançamento rápido por texto',
  };
}

function extractDateFromText(text, referenceDateIso) {
  const lower = text.toLowerCase();

  if (/\bhoje\b/i.test(lower)) {
    return {
      occurredDate: referenceDateIso,
      textWithoutDate: text.replace(/\bhoje\b/gi, ' ').trim(),
    };
  }

  if (/\bontem\b/i.test(lower)) {
    return {
      occurredDate: offsetIsoDate(referenceDateIso, -1),
      textWithoutDate: text.replace(/\bontem\b/gi, ' ').trim(),
    };
  }

  const brDateMatch = text.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (brDateMatch) {
    const day = String(Number(brDateMatch[1])).padStart(2, '0');
    const month = String(Number(brDateMatch[2])).padStart(2, '0');
    const year = resolveParsedYear(brDateMatch[3], referenceDateIso);
    return {
      occurredDate: `${year}-${month}-${day}`,
      textWithoutDate: text.replace(brDateMatch[0], ' ').trim(),
    };
  }

  return { occurredDate: referenceDateIso, textWithoutDate: text };
}

function resolveParsedYear(rawYear, referenceDateIso) {
  if (!rawYear) return referenceDateIso.slice(0, 4);
  if (rawYear.length === 2) return `20${rawYear}`;
  return rawYear.slice(0, 4);
}

function offsetIsoDate(isoDate, deltaDays) {
  const date = new Date(`${String(isoDate).slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  date.setUTCDate(date.getUTCDate() + deltaDays);
  return date.toISOString().slice(0, 10);
}

function parseBrazilianNumber(rawNumber) {
  const str = String(rawNumber || '').trim();
  if (str.includes(',')) {
    const normalized = str.replace(/\./g, '').replace(',', '.');
    return Math.round(Number(normalized) * 100) / 100;
  }
  return Math.round(Number(str) * 100) / 100;
}

function resolveQuickTransactionType(signToken, description) {
  if (signToken === '+') return 'income';
  const lower = description.toLowerCase();
  const isIncomeHint =
    /\b(salario|salário|freela|freelance|recebi|rendimento|dividendo|adiantamento|pix recebido)\b/i.test(
      lower
    );
  if (isIncomeHint) return 'income';
  return 'expense';
}

function resolveQuickCategory(type, description) {
  if (type === 'income') return 'Renda';
  const enriched = enrichStatementDescription(description, 'Outros').suggestedCategory;
  if (enriched && enriched !== 'Outros') return enriched;

  const lower = String(description || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

  if (/\b(uber|99|taxi|onibus|metro|gasolina|combustivel|estacionamento|pedagio)\b/.test(lower)) {
    return 'Transporte';
  }
  if (/\b(mercado|supermercado|atacadao|assai|carrefour|hortifruti|feira)\b/.test(lower)) {
    return 'Mercado';
  }
  if (/\b(almoco|jantar|lanche|ifood|padaria|cafe|restaurante|pizza|burger)\b/.test(lower)) {
    return 'Alimentação';
  }
  if (/\b(farmacia|drogaria|medico|consulta|academia|dentista|exame)\b/.test(lower)) {
    return 'Saúde & Fitness';
  }
  if (/\b(aluguel|condominio|luz|agua|energia|internet|gas)\b/.test(lower)) {
    return 'Moradia';
  }
  if (/\b(cinema|bar|show|viagem|praia|jogo|lazer)\b/.test(lower)) {
    return 'Lazer';
  }
  return 'Outros';
}
