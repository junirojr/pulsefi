import { isValidIsoDate, toIsoDate } from './subscriptions';
import { applyCategorizationRules } from './categorizationRules';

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
  defaultAccountName = 'Conta Principal',
  maxRows = 500,
}) {
  const existingHashes = new Set();
  for (const tx of existingTransactions) {
    if (tx.importHash) {
      existingHashes.add(tx.importHash);
    }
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
      defaultAccountName,
      withinFileCounts,
      existingHashes,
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
  defaultAccountName,
  withinFileCounts,
  existingHashes,
}) {
  const occurredDate = parseFlexibleDate(rawRow[mapping.dateIndex]);
  const description = String(rawRow[mapping.descriptionIndex] ?? '')
    .trim()
    .slice(0, 120);
  const signedAmount = parseFlexibleAmount(rawRow[mapping.amountIndex]);

  if (!occurredDate || !description || signedAmount === null) {
    return {
      rowNumber: rowIndex + 1,
      status: 'invalid',
      reason: resolveInvalidReason(occurredDate, description, signedAmount),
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
  const category = resolveImportedCategory(
    rawCategory,
    description,
    categorizationRules
  );
  const accountName =
    resolveOptionalCell(rawRow, mapping.accountIndex).slice(0, 80) ||
    defaultAccountName;

  const baseKey = `${occurredDate}|${type}|${amount.toFixed(2)}|${description.toLowerCase()}`;
  const occurrenceIndex = withinFileCounts.get(baseKey) || 0;
  withinFileCounts.set(baseKey, occurrenceIndex + 1);

  const importHash = computeImportHash({
    occurredDate,
    description,
    amount,
    type,
    occurrenceIndex,
  });

  const isDuplicate = existingHashes.has(importHash);
  const status = resolvePreviewRowStatus(isDuplicate);

  return {
    rowNumber: rowIndex + 1,
    status,
    reason: resolveRowStatusReason(isDuplicate),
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

function resolveRowStatusReason(isDuplicate) {
  if (isDuplicate) return 'Já importada anteriormente';
  return 'Pronta para importar';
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
