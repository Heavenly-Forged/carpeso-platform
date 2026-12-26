import { createContext, useCallback, useContext, useState } from "react";
import { CheckCircle2, X } from "lucide-react";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);

  const showToast = useCallback(({ title, description, actionLabel, onAction }) => {
    const id = Date.now();
    setToast({ id, title, description, actionLabel, onAction });
    setTimeout(() => {
      setToast((curr) => (curr && curr.id === id ? null : curr));
    }, 4500);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      {toast && (
        <div className="fixed top-3 sm:top-auto sm:bottom-5 right-5 z-[80] max-w-sm w-[calc(100vw-2.5rem)] bg-[#18181D] border border-white/15 rounded-lg shadow-2xl p-4 text-white animate-toast">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-white">{toast.title}</div>
              {toast.description && (
                <div className="text-[11px] text-zinc-400 mt-0.5 truncate">{toast.description}</div>
              )}
              {toast.actionLabel && toast.onAction && (
                <div className="mt-2.5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction();
                      dismissToast();
                    }}
                    className="px-3 py-1 rounded bg-[#D71920] hover:bg-[#b8141a] text-[11px] font-semibold text-white transition cursor-pointer"
                  >
                    {toast.actionLabel}
                  </button>
                  <button
                    type="button"
                    onClick={dismissToast}
                    className="text-[11px] text-zinc-400 hover:text-white transition cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={dismissToast}
              aria-label="Close message"
              className="text-zinc-500 hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
