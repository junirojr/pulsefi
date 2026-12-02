import { formatCurrency } from './formatters';
import { convertToBRL, getDaysUntil, toIsoDate } from './subscriptions';

/**
 * Monta o resumo estruturado de alertas de cobranças próximas
 * para notificações no navegador e digests por e-mail.
 * @param {Array} subscriptions
 * @param {number} usdRate
 * @param {number} [daysBefore=7]
 */
export function buildDueAlertsSummary(subscriptions, usdRate, daysBefore = 7) {
  const items = subscriptions
    .map((sub) => ({
      id: sub.id,
      name: sub.name,
      workspace: sub.workspace,
      dueDate: sub.dueDate,
      daysDiff: getDaysUntil(sub.dueDate),
      brlPrice: convertToBRL(sub.price, sub.currency, usdRate),
    }))
    .filter((item) => item.daysDiff >= 0 && item.daysDiff <= daysBefore)
    .sort((a, b) => a.daysDiff - b.daysDiff);

  const totalBrl = items.reduce((acc, item) => acc + item.brlPrice, 0);

  if (items.length === 0) {
    return {
      count: 0,
      totalBrl: 0,
      items: [],
      title: 'PulseFi: Nenhuma cobrança próxima',
      body: `Nenhum vencimento previsto para os próximos ${daysBefore} dias.`,
    };
  }

  const previewNames = items
    .slice(0, 3)
    .map((i) => `${i.name} (${i.daysDiff === 0 ? 'hoje' : `em ${i.daysDiff}d`})`)
    .join(', ');

  const extraCount = items.length > 3 ? ` e +${items.length - 3}` : '';

  return {
    count: items.length,
    totalBrl,
    items,
    title: `PulseFi: ${items.length} ${
      items.length === 1 ? 'cobrança próxima' : 'cobranças próximas'
    } (${formatCurrency(totalBrl)})`,
    body: `${previewNames}${extraCount}.`,
  };
}

/**
 * Verifica se a notificação diária automática ainda não foi disparada hoje.
 * @param {string | null} lastNotifiedDate - ISO YYYY-MM-DD
 * @param {Date} [now=new Date()]
 * @returns {boolean}
 */
export function shouldTriggerDailyNotification(lastNotifiedDate, now = new Date()) {
  const todayIso = toIsoDate(now);
  return lastNotifiedDate !== todayIso;
}
