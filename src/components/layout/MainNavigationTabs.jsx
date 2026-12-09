import {
  Calendar,
  CreditCard,
  HandCoins,
  LayoutDashboard,
  List,
  Receipt,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { resolveViewToggleClass } from '../../domain/appHelpers';

const BASE_NAV_TABS = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'cashflow', label: 'Contas & Renda', Icon: Wallet },
  { id: 'cards', label: 'Cartões', Icon: CreditCard },
  { id: 'ledger', label: 'Extrato', Icon: Receipt },
  { id: 'list', label: 'Assinaturas', Icon: List },
  { id: 'debts', label: 'Dívidas', Icon: HandCoins },
  { id: 'goals', label: 'Metas', Icon: Target },
  { id: 'investments', label: 'Investimentos', Icon: TrendingUp },
];

export function MainNavigationTabs({
  plansViewMode,
  onSelectView,
  hasAnyFinancialItems,
}) {
  return (
    <div className="sticky top-14 z-30 -mx-1 px-1 py-1.5 bg-neutral-950/90 backdrop-blur-md">
      <div
        role="tablist"
        aria-label="Modo de visualização financeira"
        className="flex items-center gap-1 bg-neutral-900/90 p-1 rounded-lg border border-white/[0.08] overflow-x-auto no-scrollbar sm:flex-wrap"
      >
        {BASE_NAV_TABS.map(({ id, label, Icon }) => {
          const isSelected = plansViewMode === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectView(id)}
              className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${resolveViewToggleClass(
                isSelected
              )}`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {label}
            </button>
          );
        })}

        {hasAnyFinancialItems && (
          <button
            type="button"
            role="tab"
            aria-selected={plansViewMode === 'calendar'}
            onClick={() => onSelectView('calendar')}
            className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${resolveViewToggleClass(
              plansViewMode === 'calendar'
            )}`}
          >
            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
            Calendário
          </button>
        )}
      </div>
    </div>
  );
}
