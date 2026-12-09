export function resolveModalTabClass(isSelected) {
  if (isSelected) return 'bg-neutral-800 text-white shadow-sm';
  return 'text-neutral-400 hover:text-white';
}

export function resolveProviderButtonClass(isSelected) {
  if (isSelected) return 'bg-white text-neutral-950 border-white';
  return 'bg-neutral-900 text-neutral-400 border-white/[0.06] hover:text-white';
}

export function resolveSubTabClass(isSelected) {
  if (isSelected) return 'bg-white/10 text-white';
  return 'text-neutral-400 hover:text-white';
}

export function resolvePostLoginToast(syncAction) {
  if (syncAction === 'pulled') return 'Conectado! Dados restaurados da nuvem.';
  return 'Conectado! Estado local sincronizado.';
}

export function resolveToggleKeysLabel(showProviderKeys) {
  if (showProviderKeys) return 'Ocultar chaves';
  return 'Configurar chaves';
}

export function resolveSyncStatusText(syncStatus) {
  if (syncStatus === 'syncing') return 'Sincronizando...';
  if (syncStatus === 'error') return 'Erro na sincronização';
  return 'Sincronizado';
}

export function resolveAuthSubmitLabel(isAuthLoading, authMode) {
  if (isAuthLoading) return 'Conectando...';
  if (authMode === 'login') return 'Entrar com E-mail';
  return 'Criar Conta & Sincronizar';
}

export function resolveSpinnerClass(isSpinning) {
  if (isSpinning) return 'animate-spin';
  return '';
}

export function resolveBrowserToggleToast(isEnabled) {
  if (isEnabled) return 'Alertas locais no navegador ativados!';
  return 'Alertas locais desativados.';
}

export function resolveBrowserTestToast(wasDispatched) {
  if (wasDispatched) return 'Notificação de teste disparada!';
  return 'Autorize notificações no navegador para testar.';
}

export function resolveBrowserToggleButtonClass(isActive) {
  if (isActive) {
    return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
  }
  return 'bg-neutral-800 text-neutral-300 hover:text-white';
}

export function resolveBrowserToggleButtonLabel(isActive) {
  if (isActive) return 'Ativo';
  return 'Ativar';
}

export function resolveSendEmailButtonLabel(isSendingEmail) {
  if (isSendingEmail) return 'Enviando...';
  return 'Enviar Resumo por E-mail Agora';
}

export function resolveAccountDeletionToast(deletedAuthAccount) {
  if (deletedAuthAccount) {
    return 'Conta e dados excluídos definitivamente da nuvem e do dispositivo.';
  }
  return 'Dados excluídos da nuvem e deste dispositivo.';
}
