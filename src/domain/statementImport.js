import { isValidIsoDate, toIsoDate } from './subscriptions';
import { applyCategorizationRules } from './categorizationRules';
import { enrichStatementDescription } from './statementIntelligence';

const DATE_COLUMN_ALIASES = [
  'data',
  'date',
  'dt',
  'ocorrencia',
  'data lancamento',
  'data da compra',
];
const DESCRIPTION_COLUMN_ALIASES = [
  'descricao',
  'description',
  'historico',
  'titulo',
  'title',
  'lancamento',
  'estabelecimento',
  'memo',
];
const AMOUNT_COLUMN_ALIASES = ['valor', 'amount', 'value', 'quantia', 'preco'];
const TYPE_COLUMN_ALIASES = ['tipo', 'type', 'natureza', 'operacao'];
const CATEGORY_COLUMN_ALIASES = ['categoria', 'category', 'grupo'];
const ACCOUNT_COLUMN_ALIASES = ['conta', 'account', 'cartao', 'banco'];

/**
 * Parses CSV text (auto-detecting ';', ',', or '\t' delimiter) into headers + data rows.
 */
export function parseCsvText(rawText) {
  if (typeof rawText !== 'string') {
    return { headers: [], rows: [], delimiter: ',' };
  }

  const cleanText = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleanText) {
    return { headers: [], rows: [], delimiter: ',' };
  }

  const firstLine = cleanText.split(/\r?\n/)[0] || '';
  const delimiter = detectCsvDelimiter(firstLine);
  const matrix = parseDelimitedMatrix(cleanText, delimiter).filter((row) =>
    row.some((cell) => String(cell || '').trim() !== '')
  );

  if (matrix.length === 0) {
    return { headers: [], rows: [], delimiter };
  }

  const headers = matrix[0].map((cell, index) => {
    const trimmed = String(cell || '').trim();
    if (trimmed) return trimmed;
    return `Coluna ${index + 1}`;
  });
  const rows = matrix.slice(1);

  return { headers, rows, delimiter };
}

/**
 * Parses an OFX 1.x (SGML) or OFX 2.x (XML) bank statement string into { headers, rows }.
 */
export function parseOfxText(rawText) {
  if (typeof rawText !== 'string') {
    return { headers: [], rows: [] };
  }

  const cleanText = rawText.replace(/^\uFEFF/, '');
  const blockRegex = /<STMTTRN>([\s\S]*?)(?:<\/STMTTRN>|(?=<STMTTRN>)|<\/BANKTRANLIST>|$)/gi;
  const rows = [];
  let match = blockRegex.exec(cleanText);

  while (match) {
    const block = match[1] || '';
    const parsedRow = parseSingleOfxBlock(block);
    if (parsedRow) {
      rows.push(parsedRow);
    }
    match = blockRegex.exec(cleanText);
  }

  if (rows.length === 0) {
    return { headers: [], rows: [] };
  }

  return {
    headers: ['Data', 'Descrição', 'Valor', 'Tipo'],
    rows,
  };
}

/**
 * Extracts financial statement rows from plain text lines recovered from a PDF.
 * Supports Brazilian bank/credit-card formats (DD/MM/YYYY, DD/MM, DD MMM, R$, D/C).
 */
export function parsePdfStatementLines(lines, referenceYear = 2026) {
  if (!Array.isArray(lines) || lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const inferredYear = inferStatementYear(lines, referenceYear);
  const rows = [];

  for (const rawLine of lines) {
    const line = String(rawLine || '').replace(/\s+/g, ' ').trim();
    if (!line || isPdfSummaryNoiseLine(line)) continue;

    const extracted = parseSinglePdfStatementLine(line, inferredYear);
    if (extracted) {
      rows.push(extracted);
    }
  }

  if (rows.length === 0) {
    return { headers: [], rows: [] };
  }

  return {
    headers: ['Data', 'Descrição', 'Valor'],
    rows,
  };
}

/**
 * Auto-detects column indices from spreadsheet headers in PT-BR or EN.
 */
export function detectColumnMapping(headers) {
  const normalizedHeaders = headers.map(normalizeHeaderToken);

  return {
    dateIndex: findMatchingColumnIndex(normalizedHeaders, DATE_COLUMN_ALIASES, 0),
    descriptionIndex: findMatchingColumnIndex(
      normalizedHeaders,
      DESCRIPTION_COLUMN_ALIASES,
      resolveFallbackIndex(headers.length, 1)
    ),
    amountIndex: findMatchingColumnIndex(
      normalizedHeaders,
      AMOUNT_COLUMN_ALIASES,
      resolveFallbackIndex(headers.length, 2)
    ),
    typeIndex: findMatchingColumnIndex(normalizedHeaders, TYPE_COLUMN_ALIASES, -1),
    categoryIndex: findMatchingColumnIndex(
      normalizedHeaders,
      CATEGORY_COLUMN_ALIASES,
      -1
    ),
    accountIndex: findMatchingColumnIndex(
      normalizedHeaders,
      ACCOUNT_COLUMN_ALIASES,
      -1
    ),
    signMode: 'signed',
  };
}

/**
 * Parses a date cell (ISO YYYY-MM-DD, BR DD/MM/YYYY, or JS Date object) to YYYY-MM-DD.
 */
export function parseFlexibleDate(rawValue) {
  if (rawValue instanceof Date && !isNaN(rawValue.getTime())) {
    return toIsoDate(rawValue);
  }

  const text = String(rawValue ?? '').trim();
  if (!text) return null;

  const isoPrefix = text.slice(0, 10);
  if (isValidIsoDate(isoPrefix)) return isoPrefix;

  const brMatch = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (!brMatch) return null;

  const day = Number(brMatch[1]);
  const month = Number(brMatch[2]);
  const year = expandTwoDigitYear(Number(brMatch[3]));
  const candidate = `${year}-${String(month).padStart(2, '0')}-${String(
    day
  ).padStart(2, '0')}`;
  if (!isValidIsoDate(candidate)) return null;
  return candidate;
}

/**
 * Parses BR/US formatted currency strings and signed numbers.
 * Examples: "R$ -1.234,56" -> -1234.56, "1,234.56" -> 1234.56, "(45,90)" -> -45.9.
 */
export function parseFlexibleAmount(rawValue) {
  if (typeof rawValue === 'number') {
    if (!Number.isFinite(rawValue)) return null;
    return roundMoney(rawValue);
  }

  let text = String(rawValue ?? '').trim();
  if (!text) return null;

  const isParenthesesNegative = text.startsWith('(') && text.endsWith(')');
  if (isParenthesesNegative) {
    text = `-${text.slice(1, -1)}`;
  }

  const cleaned = text.replace(/[R$\s\u00A0]/gi, '');
  if (!cleaned) return null;

  const normalized = normalizeDecimalSeparators(cleaned);
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed === 0) return null;
  return roundMoney(parsed);
}

/**
 * Computes a deterministic deduplication hash for an imported transaction row.
 */
export function computeImportHash({
  occurredDate,
  description,
  amount,
  type,
  occurrenceIndex = 0,
}) {
  const normalizedDesc = String(description || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
  const normalizedAmount = Math.abs(Number(amount) || 0).toFixed(2);
  const canonical = `${occurredDate}|${type}|${normalizedAmount}|${normalizedDesc}|${occurrenceIndex}`;

  const hashA = fnv1aHex(canonical, 0x811c9dc5);
  const hashB = fnv1aHex(`${canonical}#b`, 0x9e3779b1);
  return `imp_${hashA}${hashB}`;
}

/**
 * Builds preview rows with validation, deduplication against existingTransactions,
 * and within-file occurrence indexing so legitimate identical same-day entries are preserved.
 */
export function buildImportPreviewRows({
  rows,
  mapping,
  existingTransactions = [],
  categorizationRules = [],
  cleanDescriptions = false,
  defaultAccountName = 'Conta Principal',
  maxRows = 500,
}) {
  const existingHashes = new Set();
  const existingSignatures = [];
  for (const tx of existingTransactions) {
    if (tx.importHash) {
      existingHashes.add(tx.importHash);
    }
    existingSignatures.push(buildFuzzySignature(tx));
  }

  const withinFileCounts = new Map();
  const previewRows = [];
  let validCount = 0;
  let duplicateCount = 0;
  let invalidCount = 0;

  const slicedRows = rows.slice(0, maxRows);
  for (let rowIndex = 0; rowIndex < slicedRows.length; rowIndex += 1) {
    const rawRow = slicedRows[rowIndex];
    const parsedRow = parseSingleStatementRow({
      rawRow,
      rowIndex,
      mapping,
      categorizationRules,
      cleanDescriptions,
      defaultAccountName,
      withinFileCounts,
      existingHashes,
      existingSignatures,
    });

    previewRows.push(parsedRow);

    if (parsedRow.status === 'duplicate') {
      duplicateCount += 1;
      continue;
    }
    if (parsedRow.status === 'invalid') {
      invalidCount += 1;
      continue;
    }
    validCount += 1;
  }

  return {
    rows: previewRows,
    totalRows: previewRows.length,
    validCount,
    duplicateCount,
    invalidCount,
  };
}

/* ============================================================================
 * Internal helpers
 * ========================================================================== */

function parseSingleStatementRow({
  rawRow,
  rowIndex,
  mapping,
  categorizationRules,
  cleanDescriptions,
  defaultAccountName,
  withinFileCounts,
  existingHashes,
  existingSignatures = [],
}) {
  const occurredDate = parseFlexibleDate(rawRow[mapping.dateIndex]);
  const rawDescription = String(rawRow[mapping.descriptionIndex] ?? '')
    .trim()
    .slice(0, 120);
  const signedAmount = parseFlexibleAmount(rawRow[mapping.amountIndex]);

  if (!occurredDate || !rawDescription || signedAmount === null) {
    return {
      rowNumber: rowIndex + 1,
      status: 'invalid',
      reason: resolveInvalidReason(occurredDate, rawDescription, signedAmount),
      transactionDraft: null,
    };
  }

  const rawTypeCell = resolveOptionalCell(rawRow, mapping.typeIndex);
  const type = resolveImportedTransactionType(
    rawTypeCell,
    signedAmount,
    mapping.signMode
  );
  const amount = Math.abs(signedAmount);
  const rawCategory = resolveOptionalCell(rawRow, mapping.categoryIndex).slice(
    0,
    60
  );
  const { description, category } = resolveDescriptionAndCategory({
    rawDescription,
    rawCategory,
    categorizationRules,
    cleanDescriptions,
  });
  const accountName =
    resolveOptionalCell(rawRow, mapping.accountIndex).slice(0, 80) ||
    defaultAccountName;

  const baseKey = `${occurredDate}|${type}|${amount.toFixed(2)}|${rawDescription.toLowerCase()}`;
  const occurrenceIndex = withinFileCounts.get(baseKey) || 0;
  withinFileCounts.set(baseKey, occurrenceIndex + 1);

  const importHash = computeImportHash({
    occurredDate,
    description: rawDescription,
    amount,
    type,
    occurrenceIndex,
  });

  const isExactDuplicate = existingHashes.has(importHash);
  const isFuzzyDuplicate =
    !isExactDuplicate &&
    occurrenceIndex === 0 &&
    hasFuzzyDuplicateMatch(
      { occurredDate, type, amount, description },
      existingSignatures
    );
  const isDuplicate = isExactDuplicate || isFuzzyDuplicate;
  const status = resolvePreviewRowStatus(isDuplicate);

  return {
    rowNumber: rowIndex + 1,
    status,
    reason: resolveRowStatusReason(isExactDuplicate, isFuzzyDuplicate),
    transactionDraft: {
      type,
      description,
      amount,
      occurredDate,
      category,
      accountName,
      fundingSource: '',
      importHash,
      notes: 'Importado via planilha',
    },
  };
}

function detectCsvDelimiter(headerLine) {
  const semicolonCount = (headerLine.match(/;/g) || []).length;
  const commaCount = (headerLine.match(/,/g) || []).length;
  const tabCount = (headerLine.match(/\t/g) || []).length;

  if (tabCount > semicolonCount && tabCount > commaCount) return '\t';
  if (semicolonCount >= commaCount && semicolonCount > 0) return ';';
  return ',';
}

function parseDelimitedMatrix(text, delimiter) {
  const rows = [];
  let currentRow = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const nextCh = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && nextCh === '"') {
        currentField += '"';
        i += 1;
        continue;
      }
      if (ch === '"') {
        inQuotes = false;
        continue;
      }
      currentField += ch;
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      continue;
    }
    if (ch === delimiter) {
      currentRow.push(currentField);
      currentField = '';
      continue;
    }
    if (ch === '\r' && nextCh === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
      continue;
    }
    if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
      continue;
    }
    currentField += ch;
  }

  currentRow.push(currentField);
  rows.push(currentRow);
  return rows;
}

function normalizeHeaderToken(header) {
  return String(header || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findMatchingColumnIndex(normalizedHeaders, aliases, fallbackIndex) {
  for (let i = 0; i < normalizedHeaders.length; i += 1) {
    const token = normalizedHeaders[i];
    if (!token) continue;
    const matched = aliases.some(
      (alias) => token === alias || token.includes(alias)
    );
    if (matched) return i;
  }
  return fallbackIndex;
}

function resolveFallbackIndex(totalColumns, preferredIndex) {
  if (preferredIndex < totalColumns) return preferredIndex;
  return -1;
}

function expandTwoDigitYear(rawYear) {
  if (rawYear < 100) return 2000 + rawYear;
  return rawYear;
}

function normalizeDecimalSeparators(cleaned) {
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');

  if (lastComma > lastDot) {
    return cleaned.replace(/\./g, '').replace(',', '.');
  }
  if (lastDot > lastComma && lastComma !== -1) {
    return cleaned.replace(/,/g, '');
  }
  if (lastComma !== -1 && lastDot === -1) {
    return cleaned.replace(',', '.');
  }
  return cleaned;
}

function resolveImportedTransactionType(rawTypeCell, signedAmount, signMode) {
  const normalizedType = normalizeHeaderToken(rawTypeCell);
  if (
    normalizedType.includes('receita') ||
    normalizedType.includes('entrada') ||
    normalizedType.includes('credito') ||
    normalizedType === 'income'
  ) {
    return 'income';
  }
  if (
    normalizedType.includes('despesa') ||
    normalizedType.includes('saida') ||
    normalizedType.includes('debito') ||
    normalizedType === 'expense'
  ) {
    return 'expense';
  }

  if (signMode === 'expenses_positive') {
    if (signedAmount < 0) return 'income';
    return 'expense';
  }

  if (signedAmount < 0) return 'expense';
  return 'income';
}

function resolveOptionalCell(rawRow, columnIndex) {
  if (columnIndex < 0 || columnIndex >= rawRow.length) return '';
  return String(rawRow[columnIndex] ?? '').trim();
}

function resolveImportedCategory(rawCategory, description, categorizationRules) {
  if (rawCategory && rawCategory !== 'Outros') {
    return rawCategory;
  }
  return applyCategorizationRules(
    description,
    categorizationRules,
    rawCategory || 'Outros'
  );
}

function resolveDescriptionAndCategory({
  rawDescription,
  rawCategory,
  categorizationRules,
  cleanDescriptions,
}) {
  const ruleCategory = resolveImportedCategory(
    rawCategory,
    rawDescription,
    categorizationRules
  );
  if (!cleanDescriptions) {
    return { description: rawDescription, category: ruleCategory };
  }

  const enriched = enrichStatementDescription(rawDescription, ruleCategory);
  return {
    description: enriched.cleanDescription || rawDescription,
    category: enriched.suggestedCategory || ruleCategory,
  };
}

function resolveInvalidReason(occurredDate, description, signedAmount) {
  if (!occurredDate) return 'Data inválida';
  if (!description) return 'Descrição vazia';
  if (signedAmount === null) return 'Valor inválido';
  return 'Linha inválida';
}

function resolvePreviewRowStatus(isDuplicate) {
  if (isDuplicate) return 'duplicate';
  return 'new';
}

function resolveRowStatusReason(isExactDuplicate, isFuzzyDuplicate = false) {
  if (isExactDuplicate) return 'Já importada anteriormente';
  if (isFuzzyDuplicate) return 'Possível duplicata (mesmo valor e data próxima)';
  return 'Pronta para importar';
}

function buildFuzzySignature(tx) {
  const dateMs = Date.parse(`${String(tx?.occurredDate || '').slice(0, 10)}T12:00:00Z`);
  const cents = Math.round(Math.abs(Number(tx?.amount) || 0) * 100);
  return {
    dateMs: resolveSafeTimestamp(dateMs),
    type: tx?.type || 'expense',
    cents,
    tokens: tokenizeForDedup(tx?.description || ''),
  };
}

function resolveSafeTimestamp(timestamp) {
  if (Number.isFinite(timestamp)) return timestamp;
  return 0;
}

function hasFuzzyDuplicateMatch(candidate, existingSignatures) {
  if (!Array.isArray(existingSignatures) || existingSignatures.length === 0) {
    return false;
  }

  const candidateSig = buildFuzzySignature(candidate);
  if (candidateSig.dateMs === 0 || candidateSig.cents === 0) return false;
  if (candidateSig.tokens.size === 0) return false;

  const oneDayMs = 86_400_000;
  for (const existing of existingSignatures) {
    if (existing.type !== candidateSig.type) continue;
    if (existing.cents !== candidateSig.cents) continue;
    if (Math.abs(existing.dateMs - candidateSig.dateMs) > oneDayMs) continue;
    if (computeTokenJaccard(candidateSig.tokens, existing.tokens) >= 0.6) {
      return true;
    }
  }

  return false;
}

function tokenizeForDedup(text) {
  const normalized = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ');
  const tokens = normalized
    .split(/\s+/)
    .filter((token) => token.length >= 3);
  return new Set(tokens);
}

function computeTokenJaccard(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) {
      intersection += 1;
    }
  }
  const union = setA.size + setB.size - intersection;
  if (union === 0) return 0;
  return intersection / union;
}

function fnv1aHex(input, seed) {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function roundMoney(value) {
  return Math.round(value * 100) / 100;
}

const OFX_CREDIT_TYPES = new Set(['CREDIT', 'DEP', 'DIRECTDEP', 'INT', 'DIV']);
const PT_BR_MONTH_MAP = {
  jan: 1,
  fev: 2,
  mar: 3,
  abr: 4,
  mai: 5,
  jun: 6,
  jul: 7,
  ago: 8,
  set: 9,
  out: 10,
  nov: 11,
  dez: 12,
};
const PDF_SUMMARY_NOISE_PATTERN =
  /^(saldo\s+(anterior|final|do\s+dia|atual|disponivel|bloqueado)|total\s+(da\s+fatura|de\s+despesas|de\s+entradas|de\s+saidas|geral|a\s+pagar)|subtotal|pagamento\s+minimo|limite\s+(total|disponivel))/i;

function parseSingleOfxBlock(block) {
  const rawDate = extractOfxTagValue(block, 'DTPOSTED');
  const rawAmount = extractOfxTagValue(block, 'TRNAMT');
  const rawMemo = decodeXmlEntities(extractOfxTagValue(block, 'MEMO'));
  const rawName = decodeXmlEntities(extractOfxTagValue(block, 'NAME'));
  const rawType = extractOfxTagValue(block, 'TRNTYPE').toUpperCase();

  const isoDate = parseOfxDate(rawDate);
  const signedAmount = parseFlexibleAmount(rawAmount);
  const description = resolveOfxDescription(rawName, rawMemo);

  if (!isoDate || signedAmount === null || !description) {
    return null;
  }

  const typeLabel = resolveOfxTypeLabel(rawType, signedAmount);
  return [isoDate, description, signedAmount, typeLabel];
}

function extractOfxTagValue(block, tagName) {
  const regex = new RegExp(`<${tagName}>\\s*([^<\\r\\n]+)`, 'i');
  const match = block.match(regex);
  if (!match) return '';
  return String(match[1] || '').trim();
}

function parseOfxDate(rawDate) {
  const digits = String(rawDate || '').replace(/\D/g, '');
  if (digits.length < 8) return null;
  const candidate = `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(
    6,
    8
  )}`;
  if (!isValidIsoDate(candidate)) return null;
  return candidate;
}

function resolveOfxDescription(name, memo) {
  if (name && memo && name.toLowerCase() !== memo.toLowerCase()) {
    if (memo.toLowerCase().includes(name.toLowerCase())) return memo;
    return `${name} — ${memo}`;
  }
  return memo || name || '';
}

function resolveOfxTypeLabel(rawType, signedAmount) {
  if (signedAmount > 0) return 'Entrada';
  if (signedAmount < 0) return 'Saída';
  if (OFX_CREDIT_TYPES.has(rawType)) return 'Entrada';
  return 'Saída';
}

function decodeXmlEntities(text) {
  return String(text || '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .trim();
}

function inferStatementYear(lines, fallbackYear) {
  for (const rawLine of lines) {
    const line = String(rawLine || '');
    const fullDateMatch = line.match(/\b\d{1,2}[/.-]\d{1,2}[/.-](20\d{2})\b/);
    if (fullDateMatch) return Number(fullDateMatch[1]);
    const yearMatch = line.match(/\b(20\d{2})\b/);
    if (yearMatch) return Number(yearMatch[1]);
  }
  return fallbackYear;
}

function isPdfSummaryNoiseLine(line) {
  const folded = line
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
  return PDF_SUMMARY_NOISE_PATTERN.test(folded);
}

function parseSinglePdfStatementLine(line, inferredYear) {
  const dateMatch = matchLeadingPdfDate(line, inferredYear);
  if (!dateMatch) return null;

  const afterDate = line.slice(dateMatch.endIndex).trim();
  if (!afterDate) return null;

  const amountMatch = matchTrailingPdfAmount(afterDate);
  if (!amountMatch) return null;

  const description = afterDate
    .slice(0, amountMatch.startIndex)
    .replace(/^[-–—•|:\s]+/, '')
    .replace(/[-–—•|:\s]+$/, '')
    .trim();

  if (!description || description.length < 2) return null;
  return [dateMatch.isoDate, description, amountMatch.signedAmount];
}

function matchLeadingPdfDate(line, inferredYear) {
  const isoMatch = line.match(/^(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch && isValidIsoDate(isoMatch[1])) {
    return { isoDate: isoMatch[1], endIndex: isoMatch[0].length };
  }

  const fullBrMatch = line.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/);
  if (fullBrMatch) {
    const isoDate = parseFlexibleDate(fullBrMatch[0]);
    if (isoDate) return { isoDate, endIndex: fullBrMatch[0].length };
  }

  const shortBrMatch = line.match(/^(\d{1,2})\/(\d{1,2})\b/);
  if (shortBrMatch) {
    const day = String(Number(shortBrMatch[1])).padStart(2, '0');
    const month = String(Number(shortBrMatch[2])).padStart(2, '0');
    const candidate = `${inferredYear}-${month}-${day}`;
    if (isValidIsoDate(candidate)) {
      return { isoDate: candidate, endIndex: shortBrMatch[0].length };
    }
  }

  const textMonthMatch = line.match(
    /^(\d{1,2})\s+(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)(?:\.?)(?:\s+(20\d{2}))?\b/i
  );
  if (textMonthMatch) {
    const day = String(Number(textMonthMatch[1])).padStart(2, '0');
    const monthNum = PT_BR_MONTH_MAP[textMonthMatch[2].toLowerCase()];
    const year = resolveMatchedYear(textMonthMatch[3], inferredYear);
    if (monthNum) {
      const candidate = `${year}-${String(monthNum).padStart(2, '0')}-${day}`;
      if (isValidIsoDate(candidate)) {
        return { isoDate: candidate, endIndex: textMonthMatch[0].length };
      }
    }
  }

  return null;
}

function matchTrailingPdfAmount(text) {
  const regex =
    /(?:R\$\s*)?([+-]?\s*(?:\(\s*)?(?:\d{1,3}(?:\.\d{3})*|\d+),\d{2}(?:\s*\))?)(?:\s*([DC]))?$/i;
  const match = text.match(regex);
  if (!match) return null;

  const rawNumeric = match[1].replace(/\s+/g, '');
  let signedAmount = parseFlexibleAmount(rawNumeric);
  if (signedAmount === null) return null;

  const dcFlag = String(match[2] || '').toUpperCase();
  if (dcFlag === 'D' && signedAmount > 0) {
    signedAmount = -signedAmount;
  }
  if (dcFlag === 'C' && signedAmount < 0) {
    signedAmount = Math.abs(signedAmount);
  }

  return {
    signedAmount,
    startIndex: match.index,
  };
}

function resolveMatchedYear(rawYear, fallbackYear) {
  if (rawYear) return Number(rawYear);
  return fallbackYear;
}
