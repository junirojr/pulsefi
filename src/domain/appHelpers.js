import { formatCurrency } from './formatters';

export function resolveCleanedUrl(pathname, search) {
  if (search) return `${pathname}?${search}`;
  return pathname;
}

export function selectSubscriptionsByWorkspace(subscriptions, activeWorkspace) {
  if (activeWorkspace === 'ALL') return subscriptions;
  return subscriptions.filter(
    (subscription) => subscription.workspace === activeWorkspace
  );
}

export function resolveSavedToastMessage(serviceName, existingId) {
  if (existingId) return `"${serviceName}" atualizado.`;
  return `"${serviceName}" adicionado com sucesso.`;
}

export function resolveBudgetSavedToastMessage(savedBudget) {
  if (savedBudget) return `Meta mensal definida: ${formatCurrency(savedBudget)}`;
  return 'Meta de orçamento removida.';
}

export function resolveEmptyStateTitle(totalCount) {
  if (totalCount === 0) return 'Nenhuma assinatura cadastrada ainda';
  return 'Nenhuma assinatura encontrada';
}

export function resolveEmptyStateDescription(totalCount) {
  if (totalCount === 0) {
    return 'Comece adicionando sua primeira assinatura para acompanhar gastos e vencimentos.';
  }
  return 'Nenhum resultado corresponde aos filtros ou workspace selecionado.';
}

export function resolveViewToggleClass(isSelected) {
  if (isSelected) return 'bg-white text-neutral-950 shadow-sm';
  return 'text-neutral-400 hover:text-white';
}

export function resolveStatusToastMessage(nextStatus) {
  if (nextStatus === 'paused') {
    return 'Assinatura pausada! Economia somada no Raio-X.';
  }
  if (nextStatus === 'canceling') {
    return 'Marcada para cancelar antes da próxima renovação.';
  }
  return 'Status da assinatura atualizado.';
}

export function resolveIncomeToggleToast(description, nextStatus) {
  if (nextStatus === 'received') {
    return `Receita "${description}" marcada como recebida!`;
  }
  return `Receita "${description}" voltou para prevista.`;
}

export function resolveBillToggleToast(name, nextStatus) {
  if (nextStatus === 'paid') {
    return `Conta "${name}" marcada como paga!`;
  }
  return `Conta "${name}" reaberta como pendente.`;
}

export function resolveNextInstallmentTargetStatus(currentStatus) {
  if (currentStatus === 'paid') return 'pending';
  return 'paid';
}

export function resolveInstallmentToggleToast(installment, debt, nextStatus) {
  const ratio = `${installment.installmentNumber}/${installment.totalInstallments}`;
  if (nextStatus === 'paid') {
    return `Parcela ${ratio} de "${debt.title}" quitada e lançada no Extrato!`;
  }
  return `Parcela ${ratio} de "${debt.title}" reaberta.`;
}

export function resolveDebtEntrySavedToast(entryType) {
  if (entryType === 'payment') {
    return 'Pagamento registrado e lançado no Extrato!';
  }
  return 'Cobrança adicionada à dívida informal.';
}

export function resolveImportedTargetMonth(drafts, currentMonth) {
  if (!Array.isArray(drafts) || drafts.length === 0) return currentMonth;

  const hasCurrentMonth = drafts.some(
    (draft) => String(draft?.occurredDate || '').slice(0, 7) === currentMonth
  );
  if (hasCurrentMonth) return currentMonth;

  let latestMonth = null;
  for (const draft of drafts) {
    const monthKey = String(draft?.occurredDate || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(monthKey)) continue;
    if (!latestMonth || monthKey > latestMonth) {
      latestMonth = monthKey;
    }
  }
  return latestMonth || currentMonth;
}

export function resolveRuleSavedToast(existingId) {
  if (existingId) return 'Regra atualizada!';
  return 'Regra de categorização criada!';
}

export function resolveRecurringFundingSource(category) {
  const normalized = String(category || '').trim();
  if (normalized && normalized !== 'Renda') return normalized;
  return 'Outros';
}

export function resolveInvestmentSavedToast(existingId) {
  if (existingId) return 'Investimento atualizado!';
  return 'Investimento cadastrado!';
}
