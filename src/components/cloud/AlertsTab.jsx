import { useState } from 'react';
import { Bell, Mail, Send } from 'lucide-react';
import {
  resolveBrowserTestToast,
  resolveBrowserToggleButtonClass,
  resolveBrowserToggleButtonLabel,
  resolveBrowserToggleToast,
  resolveSendEmailButtonLabel,
} from './cloudModalStyles';

export function AlertsTab({
  alertPrefs,
  onUpdateAlertPrefs,
  permission,
  alertSummary,
  isSendingEmail,
  onToggleBrowserAlerts,
  onTestBrowserAlert,
  onSendEmailAlertNow,
  onShowToast,
}) {
  const [emailError, setEmailError] = useState(null);

  const handleToggleBrowser = async () => {
    const toggleOutcome = await onToggleBrowserAlerts();
    if (toggleOutcome.permission === 'unsupported') {
      onShowToast('Este navegador não suporta notificações nativas.');
      return;
    }
    if (toggleOutcome.permission === 'denied') {
      onShowToast('Permissão bloqueada nas configurações do navegador.');
      return;
    }
    onShowToast(resolveBrowserToggleToast(toggleOutcome.enabled));
  };

  const handleTestBrowser = async () => {
    const wasDispatched = await onTestBrowserAlert();
    onShowToast(resolveBrowserTestToast(wasDispatched));
  };

  const handleSendEmail = async () => {
    setEmailError(null);
    try {
      const sentSummary = await onSendEmailAlertNow();
      onShowToast(`Resumo enviado (${sentSummary.count} cobranças)!`);
    } catch (sendError) {
      setEmailError(sendError.message || 'Falha ao enviar e-mail.');
    }
  };

  const isBrowserActive =
    alertPrefs.browserEnabled && permission === 'granted';
  const browserButtonClass = resolveBrowserToggleButtonClass(isBrowserActive);
  const browserButtonLabel = resolveBrowserToggleButtonLabel(isBrowserActive);
  const sendEmailButtonLabel = resolveSendEmailButtonLabel(isSendingEmail);

  return (
    <div className="space-y-4">
      <div className="bg-neutral-950/80 border border-white/[0.07] rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
              Notificações no Navegador
            </h3>
            <p className="text-[10px] text-neutral-500 mt-0.5">
              Alerta diário ao abrir o PulseFi com faturas próximas.
            </p>
          </div>
          <button
            type="button"
            aria-pressed={isBrowserActive}
            onClick={handleToggleBrowser}
            className={`min-h-[36px] px-3 py-1 rounded-md text-[11px] font-medium transition-colors ${browserButtonClass}`}
          >
            {browserButtonLabel}
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-[11px]">
          <div className="flex items-center gap-2">
            <label htmlFor="alert-days-before" className="text-neutral-400">
              Antecedência:
            </label>
            <select
              id="alert-days-before"
              value={alertPrefs.daysBefore}
              onChange={(changeEvent) =>
                onUpdateAlertPrefs({ daysBefore: Number(changeEvent.target.value) })
              }
              className="min-h-[34px] bg-neutral-900 border border-white/10 rounded-md px-2 py-0.5 text-white text-[11px]"
            >
              <option value={3}>3 dias</option>
              <option value={5}>5 dias</option>
              <option value={7}>7 dias</option>
            </select>
          </div>
          <button
            type="button"
            onClick={handleTestBrowser}
            className="min-h-[34px] px-1 text-emerald-400 hover:text-emerald-300 font-medium"
          >
            Testar agora
          </button>
        </div>

        <p className="text-[10px] text-neutral-500">
          Resumo atual: <span className="text-neutral-300">{alertSummary.title}</span>
        </p>
      </div>

      <div className="bg-neutral-950/80 border border-white/[0.07] rounded-xl p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-indigo-400" aria-hidden="true" />
              Alertas por E-mail (Plugável)
            </h3>
            <p className="text-[10px] text-neutral-500 mt-0.5">
              Envio agendado usa Cloud Function autenticada ou EmailJS.
            </p>
          </div>
          <div>
            <label htmlFor="alert-email-driver" className="sr-only">
              Provedor de envio de e-mail
            </label>
            <select
              id="alert-email-driver"
              value={alertPrefs.emailDriver}
              onChange={(changeEvent) =>
                onUpdateAlertPrefs({ emailDriver: changeEvent.target.value })
              }
              className="min-h-[34px] bg-neutral-900 border border-white/10 rounded-md px-2 py-1 text-[11px] text-neutral-200"
            >
              <option value="webhook">Webhook / Function</option>
              <option value="emailjs">EmailJS</option>
            </select>
          </div>
        </div>

        <div>
          <label
            htmlFor="alert-email-destination"
            className="block text-[10px] text-neutral-400 mb-1"
          >
            E-mail de Destino
          </label>
          <input
            id="alert-email-destination"
            type="email"
            placeholder="voce@email.com"
            value={alertPrefs.emailAddress}
            onChange={(changeEvent) =>
              onUpdateAlertPrefs({ emailAddress: changeEvent.target.value })
            }
            className="w-full min-h-[38px] bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-xs text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
          />
        </div>

        {alertPrefs.emailDriver === 'webhook' && (
          <div className="space-y-2">
            <div>
              <label
                htmlFor="alert-webhook-url"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                URL da Cloud Function / Webhook
              </label>
              <input
                id="alert-webhook-url"
                type="url"
                placeholder="https://sua-funcao.vercel.app/api/send-email-alert"
                value={alertPrefs.webhookUrl}
                onChange={(changeEvent) =>
                  onUpdateAlertPrefs({ webhookUrl: changeEvent.target.value })
                }
                className="w-full min-h-[38px] bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
              />
            </div>
            <div>
              <label
                htmlFor="alert-webhook-secret"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                Chave Secreta (X-PulseFi-Secret)
              </label>
              <input
                id="alert-webhook-secret"
                type="password"
                placeholder="Segredo configurado em WEBHOOK_SECRET"
                value={alertPrefs.webhookSecret || ''}
                onChange={(changeEvent) =>
                  onUpdateAlertPrefs({ webhookSecret: changeEvent.target.value })
                }
                className="w-full min-h-[38px] bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2.5 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none focus:border-white/40"
              />
            </div>
          </div>
        )}

        {alertPrefs.emailDriver === 'emailjs' && (
          <div className="grid grid-cols-3 gap-1.5">
            <div>
              <label
                htmlFor="alert-emailjs-service"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                Service ID
              </label>
              <input
                id="alert-emailjs-service"
                type="text"
                placeholder="service_..."
                value={alertPrefs.emailjsServiceId}
                onChange={(changeEvent) =>
                  onUpdateAlertPrefs({ emailjsServiceId: changeEvent.target.value })
                }
                className="w-full min-h-[38px] bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="alert-emailjs-template"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                Template ID
              </label>
              <input
                id="alert-emailjs-template"
                type="text"
                placeholder="template_..."
                value={alertPrefs.emailjsTemplateId}
                onChange={(changeEvent) =>
                  onUpdateAlertPrefs({ emailjsTemplateId: changeEvent.target.value })
                }
                className="w-full min-h-[38px] bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="alert-emailjs-pubkey"
                className="block text-[10px] text-neutral-400 mb-1"
              >
                Public Key
              </label>
              <input
                id="alert-emailjs-pubkey"
                type="text"
                placeholder="user_..."
                value={alertPrefs.emailjsPublicKey}
                onChange={(changeEvent) =>
                  onUpdateAlertPrefs({ emailjsPublicKey: changeEvent.target.value })
                }
                className="w-full min-h-[38px] bg-neutral-900 border border-white/10 rounded-lg py-1.5 px-2 text-[11px] font-mono text-white placeholder-neutral-600 focus:outline-none"
              />
            </div>
          </div>
        )}

        {emailError && (
          <p role="alert" className="text-[11px] text-rose-400">
            {emailError}
          </p>
        )}

        <button
          type="button"
          onClick={handleSendEmail}
          disabled={isSendingEmail}
          className="w-full min-h-[40px] py-2 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-200 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
          {sendEmailButtonLabel}
        </button>
      </div>
    </div>
  );
}
