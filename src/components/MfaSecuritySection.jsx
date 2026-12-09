import React, { useState, useEffect, useCallback } from 'react';
import { ShieldCheck, ShieldAlert, KeyRound, Copy, Check } from 'lucide-react';
import {
  canManageSupabaseMfa,
  enrollTotpFactor,
  listMfaFactors,
  unenrollMfaFactor,
  verifyTotpFactor,
} from '../services/mfaService';

/**
 * TOTP 2FA enrollment & management panel inside CloudAccountModal.
 */
export function MfaSecuritySection({
  session,
  cloudConfig,
  onShowToast,
  onUpgradeSession,
}) {
  const [factors, setFactors] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [enrollment, setEnrollment] = useState(null);
  const [codeDraft, setCodeDraft] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const isSupported = canManageSupabaseMfa(session, cloudConfig);

  const loadFactors = useCallback(async () => {
    if (!isSupported) return;
    setIsLoading(true);
    try {
      const list = await listMfaFactors(session, cloudConfig);
      setFactors(list);
    } catch {
      setFactors([]);
    } finally {
      setIsLoading(false);
    }
  }, [isSupported, session, cloudConfig]);

  useEffect(() => {
    loadFactors();
  }, [loadFactors]);

  if (!isSupported) return null;

  const verifiedFactor = factors.find((item) => item.status === 'verified');

  const handleStartEnroll = async () => {
    setErrorMessage('');
    setIsLoading(true);
    try {
      const result = await enrollTotpFactor(session, cloudConfig);
      setEnrollment(result);
    } catch (error) {
      setErrorMessage(error?.message || 'Erro ao iniciar 2FA.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async (event) => {
    event.preventDefault();
    if (!enrollment?.factorId) return;
    setErrorMessage('');
    setIsLoading(true);
    try {
      const verifyData = await verifyTotpFactor(
        session,
        cloudConfig,
        enrollment.factorId,
        codeDraft
      );
      onUpgradeSession?.(verifyData);
      setEnrollment(null);
      setCodeDraft('');
      await loadFactors();
      if (onShowToast) {
        onShowToast('2FA ativado com sucesso na sua conta!');
      }
    } catch (error) {
      setErrorMessage(error?.message || 'Código inválido.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisableMfa = async () => {
    if (!verifiedFactor?.id) return;
    setErrorMessage('');
    setIsLoading(true);
    try {
      await unenrollMfaFactor(session, cloudConfig, verifiedFactor.id);
      await loadFactors();
      if (onShowToast) {
        onShowToast('2FA desativado.');
      }
    } catch (error) {
      setErrorMessage(error?.message || 'Falha ao desativar 2FA.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopySecret = async () => {
    if (!enrollment?.secret) return;
    try {
      await navigator.clipboard.writeText(enrollment.secret);
      setCopiedSecret(true);
      setTimeout(() => setCopiedSecret(false), 2000);
    } catch {
      setCopiedSecret(false);
    }
  };

  return (
    <div className="bg-neutral-950/70 border border-white/[0.07] rounded-xl p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {verifiedFactor && (
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          )}
          {!verifiedFactor && (
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
          )}
          <div>
            <p className="text-xs font-semibold text-white">
              Autenticação em 2 Fatores (2FA)
            </p>
            <p className="text-[11px] text-neutral-400">
              {resolveMfaSubtitle(verifiedFactor)}
            </p>
          </div>
        </div>

        {verifiedFactor && (
          <button
            type="button"
            disabled={isLoading}
            onClick={handleDisableMfa}
            className="px-2.5 py-1 rounded-md text-[11px] font-medium text-rose-400 border border-rose-500/30 hover:bg-rose-500/10 disabled:opacity-50"
          >
            Desativar
          </button>
        )}

        {!verifiedFactor && !enrollment && (
          <button
            type="button"
            disabled={isLoading}
            onClick={handleStartEnroll}
            className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            Ativar 2FA
          </button>
        )}
      </div>

      {enrollment && (
        <form onSubmit={handleVerifyCode} className="space-y-3 pt-2 border-t border-white/[0.06]">
          <p className="text-[11px] text-neutral-300">
            Escaneie o QR Code no Google Authenticator / Authy ou copie a chave abaixo:
          </p>

          {enrollment.qrCode && (
            <div className="bg-white p-2 rounded-lg w-36 h-36 mx-auto flex items-center justify-center">
              <img
                src={enrollment.qrCode}
                alt="QR Code para autenticação em 2 fatores"
                className="w-full h-full object-contain"
              />
            </div>
          )}

          {enrollment.secret && (
            <div className="flex items-center justify-between gap-2 bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5">
              <code className="text-[11px] text-emerald-300 break-all">
                {enrollment.secret}
              </code>
              <button
                type="button"
                onClick={handleCopySecret}
                aria-label="Copiar chave secreta"
                className="p-1 text-neutral-400 hover:text-white shrink-0"
              >
                {copiedSecret && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                {!copiedSecret && <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <KeyRound
                className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={codeDraft}
                onChange={(event) => setCodeDraft(event.target.value)}
                placeholder="Código de 6 dígitos"
                className="w-full bg-neutral-900 border border-white/10 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-white font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs disabled:opacity-50"
            >
              Confirmar
            </button>
          </div>
        </form>
      )}

      {errorMessage && (
        <p className="text-[11px] text-rose-400">{errorMessage}</p>
      )}
    </div>
  );
}

function resolveMfaSubtitle(verifiedFactor) {
  if (verifiedFactor) return 'Proteção TOTP ativa na sua conta';
  return 'Adicione código do Google Authenticator / Authy';
}
