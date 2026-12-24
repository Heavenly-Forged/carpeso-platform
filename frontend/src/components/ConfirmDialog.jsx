import { AlertTriangle, X } from "lucide-react";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "dark",
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  const isLight = variant === "light";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full max-w-sm rounded-lg p-6 shadow-2xl border ${
          isLight
            ? "bg-white text-zinc-900 border-zinc-200"
            : "bg-[#16161A] text-white border-white/10"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-[#D71920]/15 text-[#D71920] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <h3 className="font-display text-base font-bold tracking-tight">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className={`p-1 rounded transition cursor-pointer ${
              isLight ? "text-zinc-400 hover:text-zinc-700" : "text-zinc-400 hover:text-white"
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className={`mt-3 text-xs leading-relaxed ${isLight ? "text-zinc-600" : "text-zinc-400"}`}>
          {message}
        </p>

        <div className="mt-6 flex items-center justify-end gap-2.5 text-xs font-semibold">
          <button
            type="button"
            onClick={onCancel}
            className={`px-4 py-2 rounded-md border transition cursor-pointer ${
              isLight
                ? "border-zinc-300 text-zinc-700 hover:bg-zinc-100"
                : "border-white/15 text-zinc-300 hover:bg-white/5"
            }`}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-md bg-[#D71920] hover:bg-[#b8141a] text-white transition cursor-pointer"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
