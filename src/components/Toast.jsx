import { Check, Undo2 } from 'lucide-react';

/**
 * Accessible toast notification supporting optional Undo action.
 */
export function Toast({ toast, onDismiss }) {
  const isVisible = Boolean(toast?.message);
  const visibilityClass = resolveToastVisibilityClass(isVisible);
  const hasAction = Boolean(toast?.actionLabel) && Boolean(toast?.onAction);

  const handleActionClick = () => {
    if (!toast?.onAction) return;
    toast.onAction();
    onDismiss();
  };

  return (
    <div
      className={`fixed top-16 inset-x-4 sm:inset-x-auto sm:right-5 sm:max-w-sm z-50 transition-all duration-300 transform ${visibilityClass}`}
      role="status"
      aria-live="polite"
    >
      <div className="bg-neutral-900 border border-white/10 text-neutral-200 text-xs px-3.5 py-2.5 rounded-lg shadow-xl flex items-center gap-3">
        <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5] shrink-0" aria-hidden="true" />
        <span>{toast?.message || ''}</span>
        {hasAction && (
          <button
            type="button"
            onClick={handleActionClick}
            className="ml-1 px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-semibold flex items-center gap-1 transition-colors pointer-events-auto"
          >
            <Undo2 className="w-3 h-3" aria-hidden="true" />
            {toast.actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}

function resolveToastVisibilityClass(isVisible) {
  if (isVisible) return 'opacity-100 translate-y-0 pointer-events-auto';
  return 'opacity-0 -translate-y-2 pointer-events-none';
}
