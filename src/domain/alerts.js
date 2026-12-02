import { formatCurrency } from './formatters';
import { convertToBRL, getDaysUntil, toIsoDate } from './subscriptions';

/**
 * Builds a structured due-bills alert summary for browser notifications and email digests.
 */
export function buildDueAlertsSummary(
  subscriptions,
  usdRate,
  daysBefore = 7,
  referenceDate = new Date()
) {
  const dueSubscriptions = collectDueSubscriptions(
    subscriptions,
    usdRate,
    daysBefore,
    referenceDate
  );

  if (dueSubscriptions.length === 0) {
    return {
      count: 0,
      totalBrl: 0,
      items: [],
      title: 'PulseFi: Nenhuma cobrança próxima',
      body: `Nenhum vencimento previsto para os próximos ${daysBefore} dias.`,
    };
  }

  const totalBrl = dueSubscriptions.reduce(
    (sum, dueBill) => sum + dueBill.brlPrice,
    0
  );
  const previewNames = dueSubscriptions
    .slice(0, 3)
    .map(formatDueBillPreview)
    .join(', ');
  const overflowSuffix = formatOverflowSuffix(dueSubscriptions.length);
  const nounPhrase = resolveAlertCountLabel(dueSubscriptions.length);

  return {
    count: dueSubscriptions.length,
    totalBrl,
    items: dueSubscriptions,
    title: `PulseFi: ${dueSubscriptions.length} ${nounPhrase} (${formatCurrency(totalBrl)})`,
    body: `${previewNames}${overflowSuffix}.`,
  };
}

export function shouldTriggerDailyNotification(lastNotifiedDate, currentDate = new Date()) {
  const todayIso = toIsoDate(currentDate);
  return lastNotifiedDate !== todayIso;
}

function collectDueSubscriptions(subscriptions, usdRate, daysBefore, referenceDate) {
  return subscriptions
    .map((subscription) => ({
      id: subscription.id,
      name: subscription.name,
      workspace: subscription.workspace,
      dueDate: subscription.dueDate,
      daysDiff: getDaysUntil(subscription.dueDate, referenceDate),
      brlPrice: convertToBRL(subscription.price, subscription.currency, usdRate),
    }))
    .filter((bill) => bill.daysDiff >= 0 && bill.daysDiff <= daysBefore)
    .sort((first, second) => first.daysDiff - second.daysDiff);
}

function formatDueBillPreview(dueBill) {
  if (dueBill.daysDiff === 0) return `${dueBill.name} (hoje)`;
  return `${dueBill.name} (em ${dueBill.daysDiff}d)`;
}

function formatOverflowSuffix(totalCount) {
  if (totalCount <= 3) return '';
  return ` e +${totalCount - 3}`;
}

function resolveAlertCountLabel(count) {
  if (count === 1) return 'cobrança próxima';
  return 'cobranças próximas';
}
