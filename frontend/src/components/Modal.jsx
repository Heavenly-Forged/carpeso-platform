import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const SIZES = { sm: "sm:max-w-sm", md: "sm:max-w-md", lg: "sm:max-w-lg", xl: "sm:max-w-2xl" };

/** Accessible dialog: a bottom sheet on phones, centred from tablet size up. */
export function Modal({ title, subtitle, onClose, size = "md", variant = "dark", footer, children }) {
  const panelRef = useRef(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus();

    function onKeyDown(e) {
      if (e.key === "Escape") closeRef.current();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, []);

  const light = variant === "light";
  const line = light ? "border-zinc-200" : "border-white/10";

  return createPortal(
    <div
      className="fixed inset-0 z-[60] bg-black/75 flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${SIZES[size]} max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-xl border shadow-2xl text-xs outline-none animate-sheet-in ${
          light ? "bg-white text-zinc-900 border-zinc-200" : "bg-[#16161A] text-white border-white/15 [color-scheme:dark]"
        }`}
      >
        <div className={`flex items-start justify-between gap-3 px-5 py-4 border-b ${line}`}>
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold">{title}</h3>
            {subtitle && (
              <p className={`mt-0.5 ${light ? "text-zinc-500" : "text-zinc-400"}`}>{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`p-1.5 -mr-1.5 rounded-md transition cursor-pointer ${
              light ? "text-zinc-500 hover:bg-zinc-100" : "text-zinc-400 hover:text-white hover:bg-white/10"
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className={`px-5 py-4 border-t flex flex-wrap justify-end gap-2 ${line}`}>{footer}</div>
        )}
      </div>
    </div>,
    document.body
  );
}
