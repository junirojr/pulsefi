import React, { useState } from 'react';
import { Landmark, Plus, Trash2 } from 'lucide-react';
import { BANK_ACCOUNT_TYPES } from '../domain/bankAccounts';
import { formatCurrency } from '../domain/formatters';

/**
 * Displays liquid bank/wallet balances that feed Net Worth and Emergency Fund.
 */
export function BankAccountsCard({
  accounts,
  summary,
  onSaveAccount,
  onDeleteAccount,
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [name, setName] = useState('');
  const [accountType, setAccountType] = useState('checking');
  const [balance, setBalance] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!name.trim()) return;
    const parsedBalance = parseFloat(String(balance).replace(',', '.')) || 0;
    onSaveAccount({
      name: name.trim(),
      accountType,
      balance: parsedBalance,
      includeInEmergency: accountType !== 'benefit',
    });
    setName('');
    setBalance('');
    setIsAdding(false);
  };

  return (
    <div className="bg-neutral-900/60 border border-white/[0.06] rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Landmark className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            Saldos em Conta
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5">
            Total disponível:{' '}
            <strong className="text-emerald-400 font-mono">
              {formatCurrency(summary.totalBalance)}
            </strong>{' '}
            (soma no Patrimônio Líquido).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsAdding((prev) => !prev)}
          className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-neutral-200 text-xs font-medium"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Adicionar Conta
        </button>
      </div>

      {isAdding && (
        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap items-end gap-2 bg-neutral-950/70 border border-white/[0.07] rounded-lg p-3"
        >
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[11px] text-neutral-400 mb-1">
              Banco / Conta
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex: Nubank, Inter, Carteira"
              className="w-full bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
            />
          </div>
          <div className="w-36">
            <label className="block text-[11px] text-neutral-400 mb-1">Tipo</label>
            <select
              value={accountType}
              onChange={(event) => setAccountType(event.target.value)}
              className="w-full bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
            >
              {BANK_ACCOUNT_TYPES.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="w-32">
            <label className="block text-[11px] text-neutral-400 mb-1">
              Saldo Atual (R$)
            </label>
            <input
              type="number"
              step="0.01"
              required
              value={balance}
              onChange={(event) => setBalance(event.target.value)}
              placeholder="1500.00"
              className="w-full bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
            />
          </div>
          <button
            type="submit"
            className="min-h-[32px] px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs"
          >
            Salvar
          </button>
        </form>
      )}

      {accounts.length === 0 && !isAdding && (
        <p className="text-xs text-neutral-500">
          Cadastre seus saldos bancários atuais para refletir seu caixa real no Patrimônio Líquido e na Reserva de Emergência.
        </p>
      )}

      {accounts.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {accounts.map((acc) => (
            <div
              key={acc.id}
              className="bg-neutral-950/60 border border-white/[0.06] rounded-lg p-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate">{acc.name}</p>
                <p className="text-[11px] text-neutral-500">
                  {resolveAccountTypeLabel(acc.accountType)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-mono font-semibold text-emerald-400 tabular-nums">
                  {formatCurrency(acc.balance)}
                </span>
                <button
                  type="button"
                  onClick={() => onDeleteAccount(acc.id)}
                  aria-label={`Remover conta ${acc.name}`}
                  className="p-1 text-neutral-500 hover:text-rose-400"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function resolveAccountTypeLabel(typeId) {
  const found = BANK_ACCOUNT_TYPES.find((item) => item.id === typeId);
  if (found) return found.label;
  return 'Conta';
}
