import {
  convertToBRL,
  getMonthlyEquivalentBRL,
  normalizeSubscription,
  toIsoDate,
} from '../domain/subscriptions';

/**
 * Dispara o download de um arquivo texto no navegador.
 * @param {string} content
 * @param {string} mimeType
 * @param {string} filename
 */
function triggerBrowserDownload(content, mimeType, filename) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Exporta assinaturas para planilha CSV compatível com Excel (UTF-8 BOM + ponto e vírgula).
 * @param {Array} subscriptions
 * @param {number} usdRate
 */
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

  const escapeField = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

  const rows = subscriptions.map((sub) => {
    const brlPrice = convertToBRL(sub.price, sub.currency, usdRate);
    const monthlyBrl = getMonthlyEquivalentBRL(sub, usdRate);

    return [
      escapeField(sub.name),
      escapeField(sub.workspace),
      escapeField(sub.currency),
      sub.price.toFixed(2),
      brlPrice.toFixed(2),
      escapeField(sub.cycle === 'annual' ? 'Anual' : 'Mensal'),
      escapeField(sub.category),
      escapeField(sub.cardMeta || 'Renovação automática'),
      escapeField(sub.dueDate),
      monthlyBrl.toFixed(2),
    ].join(';');
  });

  const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\r\n');
  triggerBrowserDownload(
    csvContent,
    'text/csv;charset=utf-8;',
    `pulsefi_relatorio_${toIsoDate(new Date())}.csv`
  );
}

/**
 * Exporta backup completo do estado (assinaturas, taxa USD e orçamento mensal) em JSON.
 * @param {Array} subscriptions
 * @param {number} usdRate
 * @param {number | null} [monthlyBudget]
 */
export function exportBackupToJson(subscriptions, usdRate, monthlyBudget = null) {
  const payload = {
    app: 'PulseFi',
    version: 3,
    exportedAt: new Date().toISOString(),
    usdRate,
    monthlyBudget,
    subscriptions,
  };

  triggerBrowserDownload(
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8;',
    `pulsefi_backup_${toIsoDate(new Date())}.json`
  );
}

/**
 * Lê e valida um arquivo JSON de backup do PulseFi.
 * @param {File} file
 * @returns {Promise<{ subscriptions: Array, usdRate?: number, monthlyBudget?: number | null }>}
 */
export function parseBackupJsonFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => reject(new Error('Erro ao ler o arquivo selecionado.'));
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        const rawList = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.subscriptions)
          ? parsed.subscriptions
          : null;

        if (!rawList) {
          reject(new Error('Arquivo inválido. Use um backup JSON do PulseFi.'));
          return;
        }

        const subscriptions = rawList
          .filter((item) => item && item.name)
          .map(normalizeSubscription);

        if (subscriptions.length === 0) {
          reject(new Error('Nenhuma assinatura válida encontrada no arquivo.'));
          return;
        }

        const parsedRate = Number(parsed?.usdRate);
        const usdRate = !isNaN(parsedRate) && parsedRate > 0 ? parsedRate : undefined;

        let monthlyBudget;
        if ('monthlyBudget' in (parsed || {})) {
          const parsedBudget = Number(parsed.monthlyBudget);
          monthlyBudget =
            parsed.monthlyBudget === null || isNaN(parsedBudget) || parsedBudget <= 0
              ? null
              : parsedBudget;
        }

        resolve({ subscriptions, usdRate, monthlyBudget });
      } catch {
        reject(new Error('Erro ao interpretar o JSON do backup.'));
      }
    };

    reader.readAsText(file);
  });
}
