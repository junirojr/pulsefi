import { formatCurrency } from '../domain/formatters';

/**
 * Retorna o status atual de permissão da Web Notifications API.
 * @returns {'granted' | 'denied' | 'default' | 'unsupported'}
 */
export function getBrowserNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

/**
 * Solicita permissão de notificações nativas ao usuário.
 */
export async function requestBrowserNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.requestPermission();
}

/**
 * Dispara uma notificação nativa no navegador (ou via Service Worker se ativo).
 * @param {string} title
 * @param {string} body
 */
export async function dispatchBrowserNotification(title, body) {
  if (getBrowserNotificationPermission() !== 'granted') return false;

  const options = {
    body,
    icon: './icons/icon-192.png',
    badge: './icons/icon-192.png',
    tag: 'pulsefi-due-bills',
  };

  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration?.showNotification) {
        await registration.showNotification(title, options);
        return true;
      }
    }
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

/**
 * Envia o resumo de cobranças próximas por e-mail usando um endpoint plugável
 * (Webhook / Cloud Function / Edge Function) ou EmailJS REST API.
 * @param {object} alertPrefs
 * @param {object} summary
 */
export async function sendEmailDigest(alertPrefs, summary) {
  if (!alertPrefs.emailAddress?.trim()) {
    throw new Error('Informe um e-mail de destino antes de enviar.');
  }

  const lines = summary.items.map(
    (item) =>
      `• ${item.name} (${item.workspace}) — ${formatCurrency(item.brlPrice)} — ${
        item.daysDiff === 0 ? 'vence hoje' : `vence em ${item.daysDiff} dia(s)`
      }`
  );

  const formattedMessage =
    lines.length > 0
      ? `${summary.title}\n\n${lines.join('\n')}`
      : summary.body;

  if (alertPrefs.emailDriver === 'emailjs') {
    if (
      !alertPrefs.emailjsServiceId ||
      !alertPrefs.emailjsTemplateId ||
      !alertPrefs.emailjsPublicKey
    ) {
      throw new Error('Preencha Service ID, Template ID e Public Key do EmailJS.');
    }

    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: alertPrefs.emailjsServiceId,
        template_id: alertPrefs.emailjsTemplateId,
        user_id: alertPrefs.emailjsPublicKey,
        template_params: {
          to_email: alertPrefs.emailAddress.trim(),
          subject: summary.title,
          message: formattedMessage,
          count: summary.count,
          total: formatCurrency(summary.totalBrl),
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(errText || 'Falha ao enviar e-mail via EmailJS.');
    }
    return { delivered: true };
  }

  // Modo Webhook / Cloud Function / Edge Function
  if (!alertPrefs.webhookUrl?.trim()) {
    throw new Error(
      'Informe a URL do Webhook / Cloud Function para disparar o alerta por e-mail.'
    );
  }

  const res = await fetch(alertPrefs.webhookUrl.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to: alertPrefs.emailAddress.trim(),
      subject: summary.title,
      text: formattedMessage,
      summary,
      sentAt: new Date().toISOString(),
    }),
  });

  if (!res.ok) {
    throw new Error(`Endpoint retornou HTTP ${res.status}.`);
  }
  return { delivered: true };
}
