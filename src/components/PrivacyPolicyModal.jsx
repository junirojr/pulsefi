import React, { useEffect } from 'react';
import { ShieldCheck, X } from 'lucide-react';

/**
 * Accessible LGPD Privacy Policy dialog detailing data minimization,
 * storage location, subprocessors, and user rights (Art. 9 & Art. 18).
 */
export function PrivacyPolicyModal({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (keyEvent) => {
      if (keyEvent.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-policy-title"
        onClick={(mouseEvent) => mouseEvent.stopPropagation()}
        className="bg-neutral-900 border-t sm:border border-white/10 w-full max-w-lg rounded-t-2xl sm:rounded-xl shadow-2xl p-5 max-h-[88vh] overflow-y-auto space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            <h2
              id="privacy-policy-title"
              className="text-sm font-semibold text-white tracking-tight"
            >
              Política de Privacidade (LGPD)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar política de privacidade"
            className="min-h-[36px] min-w-[36px] rounded-md text-neutral-400 hover:text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-3.5 text-xs text-neutral-300 leading-relaxed">
          <section className="space-y-1">
            <h3 className="font-semibold text-white">1. Dados coletados e minimização</h3>
            <p className="text-neutral-400">
              O PulseFi coleta apenas o estritamente necessário para o controle das suas
              assinaturas: nomes dos serviços, valores, datas de cobrança, orçamento
              mensal e rótulo livre de pagamento (nunca informe números completos de
              cartão, CVV ou CPF). No modo convidado, nenhum dado sai do seu navegador.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-white">2. Armazenamento e segurança</h3>
            <p className="text-neutral-400">
              Quando você opta por criar conta e sincronizar na nuvem, seu e-mail e sua
              lista de assinaturas são armazenados via HTTPS no Supabase (região
              São Paulo — Brasil), protegidos por políticas de isolamento por usuário
              (Row Level Security). Ao clicar em &ldquo;Sair&rdquo;, os dados locais são
              limpos automaticamente do navegador.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-white">3. Serviços de terceiros e cookies</h3>
            <p className="text-neutral-400">
              Não utilizamos cookies de rastreamento, anúncios ou analytics de
              terceiros, nem vendemos dados. Os únicos serviços externos acionados são
              GitHub Pages (hospedagem estática), Supabase (autenticação e banco quando
              logado), Google Fonts (tipografia) e AwesomeAPI (cotação USD/BRL sob
              demanda).
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-semibold text-white">4. Seus direitos (Art. 18 da LGPD)</h3>
            <ul className="list-disc pl-4 space-y-1 text-neutral-400">
              <li>
                <strong className="text-neutral-200">Acesso e correção:</strong> edite ou
                remova qualquer assinatura diretamente no painel.
              </li>
              <li>
                <strong className="text-neutral-200">Portabilidade:</strong> exporte todos
                os seus dados em <code>.csv</code> ou <code>.json</code> pelo menu{' '}
                <strong>Dados</strong>.
              </li>
              <li>
                <strong className="text-neutral-200">Eliminação definitiva:</strong>{' '}
                exclua seus dados na nuvem e encerre sua conta diretamente pelo botão{' '}
                <strong>Excluir dados e conta</strong> em <strong>Nuvem → Conta &amp; Sync</strong>.
              </li>
            </ul>
          </section>
        </div>

        <div className="pt-3 border-t border-white/[0.08] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 py-1.5 rounded-lg bg-white hover:bg-neutral-200 text-neutral-950 font-medium text-xs transition-colors"
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}

export default PrivacyPolicyModal;
