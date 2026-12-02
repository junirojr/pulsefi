import { formatCurrency } from '../domain/formatters';

export function getBrowserNotificationPermission() {
  const isSupported = typeof window !== 'undefined' && 'Notification' in window;
  if (!isSupported) return 'unsupported';
  return Notification.permission;
}

export async function requestBrowserNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.requestPermission();
}

export async function dispatchBrowserNotification(title, body) {
  if (getBrowserNotificationPermission() !== 'granted') return false;

  const notificationOptions = {
    body,
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: 'pulsefi-due-bills',
  };

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration?.showNotification) {
        await registration.showNotification(title, notificationOptions);
        return true;
      }
    }
    new Notification(title, notificationOptions);
    return true;
  } catch {
    return false;
  }
}

export async function sendEmailDigest(alertPrefs, alertSummary) {
  if (!alertPrefs.emailAddress?.trim()) {
    throw new Error('Informe um e-mail de destino antes de enviar.');
  }

  const digestText = formatEmailDigestBody(alertSummary);

  if (alertPrefs.emailDriver === 'emailjs') {
    return sendViaEmailJs(alertPrefs, alertSummary, digestText);
  }

  return sendViaWebhook(alertPrefs, alertSummary, digestText);
}

/* ============================================================================
 * Internal email delivery helpers
 * ========================================================================== */

function formatEmailDigestBody(alertSummary) {
  if (alertSummary.items.length === 0) return alertSummary.body;

  const formattedLines = alertSummary.items.map(formatAlertLine);
  return `${alertSummary.title}\n\n${formattedLines.join('\n')}`;
}

function formatAlertLine(dueBill) {
  const duePhrase = resolveDuePhrase(dueBill.daysDiff);
  return `• ${dueBill.name} (${dueBill.workspace}) — ${formatCurrency(dueBill.brlPrice)} — ${duePhrase}`;
}

function resolveDuePhrase(daysDiff) {
  if (daysDiff === 0) return 'vence hoje';
  return `vence em ${daysDiff} dia(s)`;
}

async function sendViaEmailJs(alertPrefs, alertSummary, digestText) {
  const hasAllKeys =
    Boolean(alertPrefs.emailjsServiceId) &&
    Boolean(alertPrefs.emailjsTemplateId) &&
    Boolean(alertPrefs.emailjsPublicKey);

  if (!hasAllKeys) {
    throw new Error('Preencha Service ID, Template ID e Public Key do EmailJS.');
  }

  const emailResponse = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: alertPrefs.emailjsServiceId,
      template_id: alertPrefs.emailjsTemplateId,
      user_id: alertPrefs.emailjsPublicKey,
      template_params: {
        to_email: alertPrefs.emailAddress.trim(),
        subject: alertSummary.title,
        message: digestText,
        count: alertSummary.count,
        total: formatCurrency(alertSummary.totalBrl),
      },
    }),
  });

  if (!emailResponse.ok) {
    const errorMessage = await emailResponse.text().catch(() => '');
    throw new Error(errorMessage || 'Falha ao enviar e-mail via EmailJS.');
  }

  return { delivered: true };
}

async function sendViaWebhook(alertPrefs, alertSummary, digestText) {
  if (!alertPrefs.webhookUrl?.trim()) {
    throw new Error(
      'Informe a URL do Webhook / Cloud Function para disparar o alerta por e-mail.'
    );
  }

  const headers = { 'Content-Type': 'application/json' };
  if (alertPrefs.webhookSecret?.trim()) {
    headers['X-PulseFi-Secret'] = alertPrefs.webhookSecret.trim();
  }

  const webhookResponse = await fetch(alertPrefs.webhookUrl.trim(), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      to: alertPrefs.emailAddress.trim(),
      subject: alertSummary.title,
      text: digestText,
      summary: alertSummary,
      sentAt: new Date().toISOString(),
    }),
  });

  if (!webhookResponse.ok) {
    throw new Error(`Endpoint retornou HTTP ${webhookResponse.status}.`);
  }

  return { delivered: true };
}
