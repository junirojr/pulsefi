import {
  parseCsvText,
  parseOfxText,
  parsePdfStatementLines,
} from '../domain/statementImport';

const MAX_SPREADSHEET_SIZE_BYTES = 10 * 1024 * 1024;

/**
 * Parses a client-side .csv, .xlsx, .ofx, or .pdf file into { headers, rows } without uploading it.
 */
export async function parseStatementSpreadsheetFile(selectedFile) {
  if (!selectedFile) {
    throw new Error('Selecione um arquivo .csv, .xlsx, .ofx ou .pdf.');
  }
  if (selectedFile.size > MAX_SPREADSHEET_SIZE_BYTES) {
    throw new Error('Arquivo muito grande (máximo 10 MB).');
  }

  const lowerName = String(selectedFile.name || '').toLowerCase();
  if (lowerName.endsWith('.xlsx')) {
    return parseXlsxSpreadsheet(selectedFile);
  }
  if (lowerName.endsWith('.ofx')) {
    const rawText = await readFileAsTextWithFallback(selectedFile);
    const parsed = parseOfxText(rawText);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      throw new Error(
        'Nenhuma transação encontrada no arquivo OFX. Verifique se é um extrato bancário válido.'
      );
    }
    return parsed;
  }
  if (lowerName.endsWith('.pdf')) {
    return parsePdfStatement(selectedFile);
  }
  if (lowerName.endsWith('.csv') || lowerName.endsWith('.txt')) {
    const rawText = await readFileAsTextWithFallback(selectedFile);
    const parsed = parseCsvText(rawText);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      throw new Error('Nenhuma linha encontrada no arquivo CSV.');
    }
    return {
      headers: parsed.headers,
      rows: parsed.rows,
    };
  }

  throw new Error(
    'Formato não suportado. Use arquivos .csv, .xlsx, .ofx ou .pdf.'
  );
}

async function parseXlsxSpreadsheet(selectedFile) {
  let matrix;
  try {
    const readXlsxModule = await import('read-excel-file/browser');
    matrix = await extractFirstSheetMatrix(readXlsxModule, selectedFile);
  } catch {
    throw new Error(
      'Arquivo .xlsx inválido ou corrompido. Verifique se é uma planilha Excel válida.'
    );
  }
  const nonEmptyRows = matrix
    .filter(
      (row) => Array.isArray(row) && row.some((cell) => cell !== null && cell !== '')
    )
    .map((row) => row.map(normalizeXlsxCell));

  if (nonEmptyRows.length < 2) {
    throw new Error('A planilha .xlsx precisa ter cabeçalho e ao menos 1 linha.');
  }

  const headers = nonEmptyRows[0].map((cell, index) => {
    const label = String(cell ?? '').trim();
    if (label) return label;
    return `Coluna ${index + 1}`;
  });

  return {
    headers,
    rows: nonEmptyRows.slice(1),
  };
}

async function extractFirstSheetMatrix(readXlsxModule, selectedFile) {
  if (typeof readXlsxModule.readSheet === 'function') {
    return readXlsxModule.readSheet(selectedFile);
  }

  const readXlsxFile = readXlsxModule.default || readXlsxModule;
  const result = await readXlsxFile(selectedFile);
  if (!Array.isArray(result) || result.length === 0) {
    return [];
  }
  if (Array.isArray(result[0])) {
    return result;
  }
  if (Array.isArray(result[0]?.data)) {
    return result[0].data;
  }
  return [];
}

function normalizeXlsxCell(cell) {
  if (cell instanceof Date && !isNaN(cell.getTime())) {
    return cell.toISOString().slice(0, 10);
  }
  return cell;
}

async function parsePdfStatement(selectedFile) {
  let pdfDocument;
  try {
    const [pdfjsLib, workerModule] = await Promise.all([
      import('pdfjs-dist/build/pdf.min.mjs'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]);
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;

    const buffer = await selectedFile.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
    pdfDocument = await loadingTask.promise;
  } catch {
    throw new Error(
      'Arquivo PDF inválido, corrompido ou protegido por senha.'
    );
  }

  const extractedLines = [];
  for (let pageIndex = 1; pageIndex <= pdfDocument.numPages; pageIndex += 1) {
    const page = await pdfDocument.getPage(pageIndex);
    const textContent = await page.getTextContent();
    const pageLines = groupPdfItemsIntoLines(textContent.items || []);
    extractedLines.push(...pageLines);
  }

  const parsed = parsePdfStatementLines(
    extractedLines,
    new Date().getFullYear()
  );
  if (parsed.headers.length === 0 || parsed.rows.length === 0) {
    throw new Error(
      'Não foi possível extrair lançamentos deste PDF (pode ser um PDF escaneado/imagem). Tente exportar em .OFX ou .CSV do seu banco.'
    );
  }

  return parsed;
}

function groupPdfItemsIntoLines(items) {
  const rows = [];
  const Y_TOLERANCE = 3;

  for (const item of items) {
    const text = String(item?.str || '').trim();
    if (!text) continue;
    const x = Number(item?.transform?.[4] || 0);
    const y = Number(item?.transform?.[5] || 0);

    const existingRow = rows.find((row) => Math.abs(row.y - y) <= Y_TOLERANCE);
    if (existingRow) {
      existingRow.cells.push({ x, text });
      continue;
    }
    rows.push({ y, cells: [{ x, text }] });
  }

  return rows
    .sort((rowA, rowB) => rowB.y - rowA.y)
    .map((row) =>
      row.cells
        .sort((cellA, cellB) => cellA.x - cellB.x)
        .map((cell) => cell.text)
        .join(' ')
        .trim()
    )
    .filter(Boolean);
}

function readFileAsTextWithFallback(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Erro ao ler o arquivo selecionado.'));
    reader.onload = (event) => {
      const text = String(event.target?.result || '');
      if (text.includes('\uFFFD')) {
        const latinReader = new FileReader();
        latinReader.onerror = () => resolve(text);
        latinReader.onload = (latinEvent) =>
          resolve(String(latinEvent.target?.result || text));
        latinReader.readAsText(file, 'ISO-8859-1');
        return;
      }
      resolve(text);
    };
    reader.readAsText(file, 'UTF-8');
  });
}
