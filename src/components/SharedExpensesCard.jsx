import React, { useState } from 'react';
import { Users, Plus, CheckCircle2, RotateCcw, Trash2 } from 'lucide-react';
import { formatCurrency, formatShortDate } from '../domain/formatters';

/**
 * Couple / Household shared expense tracker with automatic monthly settlement.
 */
export function SharedExpensesCard({
  settlement,
  selectedMonth,
  onAddSharedExpense,
  onToggleSettled,
  onDeleteSharedExpense,
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [description, setDescription] = useState('');
  const [partnerName, setPartnerName] = useState('Gabi');
  const [amount, setAmount] = useState('');
  const [splitPercent, setSplitPercent] = useState('50');
  const [paidBy, setPaidBy] = useState('me');

  const handleSubmit = (event) => {
    event.preventDefault();
    const parsedAmount = parseFloat(String(amount).replace(',', '.'));
    if (!description.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return;
    }

    onAddSharedExpense({
      description: description.trim(),
      partnerName: partnerName.trim() || 'Parceiro(a)',
      amount: parsedAmount,
      splitPercent: Number(splitPercent) || 50,
      paidBy,
      occurredDate: `${selectedMonth}-10`,
      status: 'open',
    });

    setDescription('');
    setAmount('');
    setIsAdding(false);
  };

  return (
    <div className="bg-neutral-900/60 border border-white/[0.06] rounded-xl p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-pink-400" aria-hidden="true" />
            Divisão de Contas — Modo Casal / Casa ({selectedMonth})
          </h3>
          <p className="text-xs text-neutral-400 mt-0.5">
            Registre despesas divididas (50/50 ou personalizado) e veja quem deve acertar com quem.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsAdding((prev) => !prev)}
          className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-neutral-200 text-xs font-medium"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Nova Divisão
        </button>
      </div>

      {settlement.byPartner.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {settlement.byPartner.map((entry) => (
            <div
              key={entry.partnerName}
              className="bg-neutral-950/70 border border-white/[0.07] rounded-lg p-3 flex items-center justify-between gap-2"
            >
              <div>
                <p className="text-xs font-semibold text-white">{entry.partnerName}</p>
                <p className="text-[11px] text-neutral-400">
                  {resolveSettlementMessage(entry.partnerName, entry.netBalance)}
                </p>
              </div>
              <span
                className={`text-sm font-mono font-bold tabular-nums ${resolveSettlementTone(
                  entry.netBalance
                )}`}
              >
                {formatCurrency(Math.abs(entry.netBalance))}
              </span>
            </div>
          ))}
        </div>
      )}

      {isAdding && (
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-6 gap-2 bg-neutral-950/70 border border-white/[0.07] rounded-lg p-3"
        >
          <input
            type="text"
            required
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Ex: Mercado, Aluguel, Luz"
            className="sm:col-span-2 bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
          />
          <input
            type="text"
            required
            value={partnerName}
            onChange={(event) => setPartnerName(event.target.value)}
            placeholder="Pessoa (ex: Gabi)"
            className="bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white"
          />
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="Valor total"
            className="bg-neutral-900 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white font-mono"
          />
          <select
            value={paidBy}
            onChange={(event) => setPaidBy(event.target.value)}
            className="bg-neutral-900 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white"
          >
            <option value="me">Eu paguei</option>
            <option value="partner">Outra pessoa pagou</option>
          </select>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min="1"
              max="99"
              value={splitPercent}
              onChange={(event) => setSplitPercent(event.target.value)}
              title="Sua porcentagem (%)"
              className="w-16 bg-neutral-900 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white font-mono"
            />
            <button
              type="submit"
              className="flex-1 min-h-[32px] px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-semibold text-xs"
            >
              Salvar
            </button>
          </div>
        </form>
      )}

      {settlement.monthItems.length > 0 && (
        <div className="space-y-1.5">
          {settlement.monthItems.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 bg-neutral-950/50 border border-white/[0.05] rounded-lg px-3 py-2 text-xs"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium text-neutral-200 truncate">
                  {item.description}{' '}
                  <span className="text-[11px] text-neutral-500">
                    ({item.splitPercent}/{100 - item.splitPercent} com {item.partnerName})
                  </span>
                </p>
                <p className="text-[11px] text-neutral-500">
                  {formatShortDate(item.occurredDate)} • {resolvePaidByLabel(item.paidBy, item.partnerName)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-mono font-semibold text-white tabular-nums">
                  {formatCurrency(item.amount)}
                </span>
                <button
                  type="button"
                  onClick={() => onToggleSettled(item)}
                  className={`px-2 py-1 rounded text-[11px] font-medium inline-flex items-center gap-1 ${resolveSettledBtnClass(
                    item.status
                  )}`}
                >
                  {item.status === 'settled' && <RotateCcw className="w-3 h-3" />}
                  {item.status !== 'settled' && <CheckCircle2 className="w-3 h-3" />}
                  {resolveSettledBtnLabel(item.status)}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSharedExpense(item.id)}
                  aria-label={`Remover ${item.description}`}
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

function resolveSettlementMessage(partnerName, netBalance) {
  if (netBalance > 0) return `${partnerName} deve te transferir`;
  if (netBalance < 0) return `Você deve transferir para ${partnerName}`;
  return 'Tudo acertado';
}

function resolveSettlementTone(netBalance) {
  if (netBalance > 0) return 'text-emerald-400';
  if (netBalance < 0) return 'text-rose-400';
  return 'text-neutral-400';
}

function resolvePaidByLabel(paidBy, partnerName) {
  if (paidBy === 'me') return 'Pago por você';
  return `Pago por ${partnerName}`;
}

function resolveSettledBtnClass(status) {
  if (status === 'settled') return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/25';
  return 'bg-white/[0.06] text-neutral-300 hover:text-white';
}

function resolveSettledBtnLabel(status) {
  if (status === 'settled') return 'Acertado';
  return 'Acertar';
}
