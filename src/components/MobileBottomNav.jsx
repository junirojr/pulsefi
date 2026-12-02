import React from 'react';
import {
  Plus,
  LayoutDashboard,
  CreditCard,
  BarChart3,
  Settings,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'geral', label: 'Geral', Icon: LayoutDashboard },
  { id: 'planos', label: 'Planos', Icon: CreditCard },
  { id: 'analise', label: 'Análise', Icon: BarChart3 },
  { id: 'ajustes', label: 'Reset', Icon: Settings, title: 'Restaurar dados demo' },
];

/**
 * Navegação inferior fixa e botão flutuante (FAB) exclusivos para mobile.
 */
export function MobileBottomNav({ activeTab, onNavigate, onOpenAddModal }) {
  return (
    <>
      <div className="fixed bottom-20 right-4 z-40 lg:hidden">
        <button
          onClick={onOpenAddModal}
          className="min-h-[46px] px-4 rounded-full bg-white text-neutral-950 font-semibold text-xs flex items-center gap-2 shadow-[0_4px_20px_rgba(0,0,0,0.7)] active:scale-95 transition-transform"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          Nova Assinatura
        </button>
      </div>

      <nav className="fixed bottom-0 w-full z-40 pb-safe bg-neutral-950/90 backdrop-blur-xl border-t border-white/[0.08] lg:hidden">
        <div className="h-16 px-3 flex items-center justify-around">
          {NAV_ITEMS.map(({ id, label, Icon, title }) => {
            const isActive = activeTab === id && id !== 'ajustes';
            return (
              <button
                key={id}
                onClick={() => onNavigate(id)}
                title={title}
                className={`min-w-[56px] min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive
                    ? 'text-white font-semibold'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] tracking-wider uppercase">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
