import {
  convertToBRL,
  getMonthlyEquivalentBRL,
  normalizeSubscription,
  toIsoDate,
} from '../domain/subscriptions';

export function exportSubscriptionsToCsv(subscriptions, usdRate) {
  const headers = [
    'Serviço',
    'Workspace',
    'Moeda',
    'Preço Original',
    'Preço em R$',
    'Frequência',
    'Categoria',
    'Forma de Pagamento',
    'Próxima Cobrança',
    'Equivalente Mensal (R$)',
  ];

  const csvRows = subscriptions.map((subscription) =>
    formatSubscriptionCsvRow(subscription, usdRate)
  );
  const csvContent = '\uFEFF' + [headers.join(';'), ...csvRows].join('\r\n');

  triggerBrowserDownload(
    csvContent,
    'text/csv;charset=utf-8;',
    `pulsefi_relatorio_${toIsoDate(new Date())}.csv`
  );
}

export function exportBackupToJson(subscriptions, usdRate, monthlyBudget = null) {
  const backupPayload = {
    app: 'PulseFi',
    version: 3,
    exportedAt: new Date().toISOString(),
    usdRate,
    monthlyBudget,
    subscriptions,
  };

  triggerBrowserDownload(
    JSON.stringify(backupPayload, null, 2),
    'application/json;charset=utf-8;',
    `pulsefi_backup_${toIsoDate(new Date())}.json`
  );
}

export function parseBackupJsonFile(backupFile) {
  return new Promise((resolve, reject) => {
    const fileReader = new FileReader();

    fileReader.onerror = () =>
      reject(new Error('Erro ao ler o arquivo selecionado.'));

    fileReader.onload = (loadEvent) => {
      try {
        const parsedBackup = JSON.parse(loadEvent.target.result);
        const validatedBackup = extractValidatedBackupPayload(parsedBackup);
        resolve(validatedBackup);
      } catch (parseError) {
        reject(
          new Error(
            parseError?.message || 'Erro ao interpretar o JSON do backup.'
          )
        );
      }
    };

    fileReader.readAsText(backupFile);
  });
}

function formatSubscriptionCsvRow(subscription, usdRate) {
  const brlPrice = convertToBRL(subscription.price, subscription.currency, usdRate);
  const monthlyBrl = getMonthlyEquivalentBRL(subscription, usdRate);
  const cycleLabel = resolveCycleLabel(subscription.cycle);

  return [
    escapeCsvField(subscription.name),
    escapeCsvField(subscription.workspace),
    escapeCsvField(subscription.currency),
    subscription.price.toFixed(2),
    brlPrice.toFixed(2),
    escapeCsvField(cycleLabel),
    escapeCsvField(subscription.category),
    escapeCsvField(subscription.cardMeta || 'Renovação automática'),
    escapeCsvField(subscription.dueDate),
    monthlyBrl.toFixed(2),
  ].join(';');
}

function resolveCycleLabel(cycle) {
  if (cycle === 'annual') return 'Anual';
  return 'Mensal';
}

const MAX_IMPORTED_SUBSCRIPTIONS = 500;
const CSV_FORMULA_PREFIX_PATTERN = /^[=+\-@\t\r]/;

export function escapeCsvField(rawValue) {
  const stringValue = String(rawValue ?? '');
  const sanitized = neutralizeCsvFormula(stringValue);
  return `"${sanitized.replace(/"/g, '""')}"`;
}

function neutralizeCsvFormula(textValue) {
  if (CSV_FORMULA_PREFIX_PATTERN.test(textValue)) {
    return `'${textValue}`;
  }
  return textValue;
}

export function extractValidatedBackupPayload(parsedBackup) {
  const rawSubscriptions = resolveRawSubscriptionsArray(parsedBackup);
  if (!rawSubscriptions) {
    throw new Error('Arquivo inválido. Use um backup JSON do PulseFi.');
  }

  const subscriptions = rawSubscriptions
    .slice(0, MAX_IMPORTED_SUBSCRIPTIONS)
    .filter((entry) => Boolean(entry && String(entry.name || '').trim()))
    .map(normalizeSubscription);

  if (subscriptions.length === 0) {
    throw new Error('Nenhuma assinatura válida encontrada no arquivo.');
  }

  return {
    subscriptions,
    usdRate: extractOptionalPositiveNumber(parsedBackup?.usdRate),
    monthlyBudget: extractOptionalBudget(parsedBackup),
  };
}

function resolveRawSubscriptionsArray(parsedBackup) {
  if (Array.isArray(parsedBackup)) return parsedBackup;
  if (Array.isArray(parsedBackup?.subscriptions)) return parsedBackup.subscriptions;
  return null;
}

function extractOptionalPositiveNumber(candidate) {
  const numeric = Number(candidate);
  const isPositive = !isNaN(numeric) && numeric > 0;
  if (!isPositive) return undefined;
  return numeric;
}

function extractOptionalBudget(parsedBackup) {
  const hasBudgetProperty =
    parsedBackup && typeof parsedBackup === 'object' && 'monthlyBudget' in parsedBackup;
  if (!hasBudgetProperty) return undefined;
  if (parsedBackup.monthlyBudget === null) return null;

  const numericBudget = Number(parsedBackup.monthlyBudget);
  const isPositiveBudget = !isNaN(numericBudget) && numericBudget > 0;
  if (!isPositiveBudget) return null;

  return numericBudget;
}

function triggerBrowserDownload(content, mimeType, filename) {
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchorElement = document.createElement('a');
  anchorElement.href = objectUrl;
  anchorElement.download = filename;
  document.body.appendChild(anchorElement);
  anchorElement.click();
  document.body.removeChild(anchorElement);
  URL.revokeObjectURL(objectUrl);
}
