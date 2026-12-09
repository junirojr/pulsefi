import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  LogOut,
  Pencil,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { MfaSecuritySection } from '../MfaSecuritySection';
import {
  resolveAccountDeletionToast,
  resolveSpinnerClass,
  resolveSyncStatusText,
} from './cloudModalStyles';

export function CloudProfilePanel({
  session,
  cloudConfig,
  syncStatus,
  lastSyncedAt,
  isAuthLoading,
  onSignOut,
  onSyncNow,
  onUpdateDisplayName,
  onDeleteAccountAndData,
  onUpgradeSession,
  onShowToast,
  onError,
}) {
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [isSavingName, setIsSavingName] = useState(false);

  const handleStartEditName = () => {
    onError(null);
    setDisplayNameDraft(session?.displayName || '');
    setIsEditingName(true);
  };

  const handleSaveDisplayName = async (formEvent) => {
    formEvent.preventDefault();
    if (!onUpdateDisplayName) return;
    onError(null);
    setIsSavingName(true);
    try {
      await onUpdateDisplayName(displayNameDraft);
      setIsEditingName(false);
      onShowToast('Nome de exibição atualizado!');
    } catch (nameError) {
      onError(nameError?.message || 'Erro ao atualizar nome.');
    } finally {
      setIsSavingName(false);
    }
  };

  const handleManualSync = async () => {
    onError(null);
    try {
      await onSyncNow();
      onShowToast('Sincronização concluída!');
    } catch (syncError) {
      onError(syncError.message || 'Erro ao sincronizar.');
    }
  };

  const handleConfirmDeleteAccount = async () => {
    onError(null);
    try {
      const deletionResult = await onDeleteAccountAndData();
      setIsConfirmingDelete(false);
      onShowToast(resolveAccountDeletionToast(deletionResult.deletedAuthAccount));
    } catch (deleteError) {
      onError(deleteError.message || 'Erro ao excluir dados da conta.');
    }
  };

  const syncStatusText = resolveSyncStatusText(syncStatus);
  const syncSpinnerClass = resolveSpinnerClass(syncStatus === 'syncing');

  return (
    <div className="bg-neutral-950/70 border border-emerald-500/25 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {!isEditingName && (
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold text-white truncate">
                {session.displayName}
              </span>
              <button
                type="button"
                onClick={handleStartEditName}
                aria-label="Editar nome de exibição"
                title="Editar nome de exibição"
                className="p-1 rounded text-neutral-400 hover:text-white hover:bg-white/[0.06] shrink-0 transition-colors"
              >
                <Pencil className="w-3 h-3" aria-hidden="true" />
              </button>
              <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 shrink-0">
                {session.provider}
              </span>
            </div>
          )}

          {isEditingName && (
            <form
              onSubmit={handleSaveDisplayName}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                required
                minLength={2}
                maxLength={60}
                autoFocus
                value={displayNameDraft}
                onChange={(event) => setDisplayNameDraft(event.target.value)}
                placeholder="Seu nome"
                aria-label="Novo nome de exibição"
                className="w-full bg-neutral-900 border border-emerald-500/40 rounded-md px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                disabled={isSavingName}
                aria-label="Salvar nome"
                className="p-1.5 rounded-md bg-emerald-500 hover:bg-emerald-400 text-neutral-950 disabled:opacity-50 shrink-0"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsEditingName(false)}
                aria-label="Cancelar edição do nome"
                className="p-1.5 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-300 shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>
          )}

          <p className="text-[11px] text-neutral-400 truncate mt-0.5 pl-6">
            {session.email}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onSignOut();
            onShowToast('Sessão encerrada. Modo local ativo.');
          }}
          className="min-h-[38px] px-2.5 py-1.5 rounded-lg bg-neutral-900 border border-white/10 text-neutral-300 hover:text-rose-400 text-[11px] flex items-center gap-1"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          Sair
        </button>
      </div>

      <div className="pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[11px]">
        <span className="text-neutral-400">
          Status: <strong className="text-emerald-400">{syncStatusText}</strong>
          {lastSyncedAt &&
            ` • ${new Date(lastSyncedAt).toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            })}`}
        </span>
        <button
          type="button"
          onClick={handleManualSync}
          disabled={syncStatus === 'syncing'}
          className="min-h-[34px] inline-flex items-center gap-1 text-white hover:text-emerald-300 font-medium disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${syncSpinnerClass}`} aria-hidden="true" />
          Sincronizar
        </button>
      </div>

      <MfaSecuritySection
        session={session}
        cloudConfig={cloudConfig}
        onShowToast={onShowToast}
        onUpgradeSession={onUpgradeSession}
      />

      <div className="pt-2.5 border-t border-white/[0.06]">
        {!isConfirmingDelete && (
          <button
            type="button"
            onClick={() => setIsConfirmingDelete(true)}
            className="text-[11px] text-rose-400/90 hover:text-rose-300 flex items-center gap-1.5 font-medium transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Excluir dados da nuvem e encerrar conta (LGPD)
          </button>
        )}

        {isConfirmingDelete && (
          <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 space-y-2">
            <p className="text-[11px] text-rose-200 leading-relaxed">
              Isso apaga definitivamente suas assinaturas da nuvem e limpa este
              dispositivo. Deseja continuar?
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsConfirmingDelete(false)}
                className="min-h-[32px] px-2.5 py-1 rounded-md text-[11px] text-neutral-300 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isAuthLoading}
                onClick={handleConfirmDeleteAccount}
                className="min-h-[32px] px-3 py-1 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold disabled:opacity-50"
              >
                Confirmar exclusão
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
