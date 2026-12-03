import { parseCsvText } from '../domain/statementImport';

const MAX_SPREADSHEET_SIZE_BYTES = 5 * 1024 * 1024;

/**
 * Parses a client-side .csv or .xlsx file into { headers, rows } without uploading it.
 */
export async function parseStatementSpreadsheetFile(selectedFile) {
  if (!selectedFile) {
    throw new Error('Selecione um arquivo .csv ou .xlsx.');
  }
  if (selectedFile.size > MAX_SPREADSHEET_SIZE_BYTES) {
    throw new Error('Arquivo muito grande (máximo 5 MB).');
  }

  const lowerName = String(selectedFile.name || '').toLowerCase();
  if (lowerName.endsWith('.xlsx')) {
    return parseXlsxSpreadsheet(selectedFile);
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

  throw new Error('Formato não suportado. Use arquivos .csv ou .xlsx.');
}

async function parseXlsxSpreadsheet(selectedFile) {
  const readXlsxModule = await import('read-excel-file/browser');
  const readXlsxFile = readXlsxModule.default || readXlsxModule;
  const matrix = await readXlsxFile(selectedFile);
  const nonEmptyRows = matrix.filter(
    (row) => Array.isArray(row) && row.some((cell) => cell !== null && cell !== '')
  );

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
