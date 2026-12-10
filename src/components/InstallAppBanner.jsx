import { Smartphone, X } from 'lucide-react';

/**
 * Discrete banner promoting native PWA installation on Android/desktop
 * or Safari iOS "Add to Home Screen" instructions.
 */
export function InstallAppBanner({
  canInstall,
  isIosInstallable,
  onInstall,
  onDismiss,
}) {
  if (!canInstall && !isIosInstallable) return null;

  const subtitle = resolveInstallSubtitle(canInstall);

  return (
    <section
      aria-label="Instalar PulseFi como aplicativo"
      className="bg-neutral-900/80 border border-emerald-500/25 rounded-xl p-3.5 mb-4 flex items-center justify-between gap-3"
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <span className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
          <Smartphone className="w-4 h-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold text-white">
            Instale o PulseFi como App
          </p>
          <p className="text-[11px] text-neutral-400 leading-snug">
            {subtitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {canInstall && (
          <button
            type="button"
            onClick={onInstall}
            className="min-h-[34px] px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs transition-colors"
          >
            Instalar
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dispensar aviso de instalação do app"
          className="w-8 h-8 rounded-lg text-neutral-500 hover:text-neutral-200 hover:bg-white/5 inline-flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

function resolveInstallSubtitle(canInstall) {
  if (canInstall) {
    return 'Acesso rápido na tela inicial, funciona offline e sem precisar de loja.';
  }
  return "No Safari, toque em Compartilhar e escolha 'Adicionar à Tela de Início'.";
}
