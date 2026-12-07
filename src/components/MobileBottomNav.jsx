import React from 'react';
import {
  Plus,
  LayoutDashboard,
  CreditCard,
  BarChart3,
  UserCircle2,
} from 'lucide-react';

const NAVIGATION_TABS = [
  { id: 'overview', label: 'Geral', Icon: LayoutDashboard },
  { id: 'plans', label: 'Planos', Icon: CreditCard },
  { id: 'analytics', label: 'Análise', Icon: BarChart3 },
  { id: 'cloud', label: 'Conta', Icon: UserCircle2 },
];

/**
 * Mobile sticky bottom navigation bar and floating action button (FAB).
 * Destructive actions are intentionally excluded from primary navigation.
 */
export function MobileBottomNav({
  activeTab,
  showAddFab = true,
  onNavigate,
  onOpenAddModal,
}) {
  return (
    <>
      {showAddFab && (
        <div className="fixed bottom-20 right-4 z-40 sm:hidden">
          <button
            type="button"
            onClick={onOpenAddModal}
            className="min-h-[48px] px-4 rounded-full bg-white text-neutral-950 font-semibold text-xs flex items-center gap-2 shadow-[0_4px_20px_rgba(0,0,0,0.7)] active:scale-95 transition-transform"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
            Nova Assinatura
          </button>
        </div>
      )}

      <nav
        aria-label="Principal"
        className="fixed bottom-0 w-full z-40 pb-safe bg-neutral-950/90 backdrop-blur-xl border-t border-white/[0.08] lg:hidden"
      >
        <ul className="h-16 px-3 flex items-center justify-around" role="list">
          {NAVIGATION_TABS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            const tabClass = resolveNavTabClass(isActive);

            return (
              <li key={id}>
                <button
                  type="button"
                  aria-current={resolveAriaCurrent(isActive)}
                  onClick={() => onNavigate(id)}
                  className={`min-w-[56px] min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${tabClass}`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  <span className="text-[10px] tracking-wider uppercase">
                    {label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

function resolveNavTabClass(isActive) {
  if (isActive) return 'text-white font-semibold';
  return 'text-neutral-400 hover:text-neutral-200';
}

function resolveAriaCurrent(isActive) {
  if (isActive) return 'page';
  return undefined;
}
