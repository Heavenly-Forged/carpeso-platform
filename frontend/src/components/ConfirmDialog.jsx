import { Loader2 } from "lucide-react";
import { Modal } from "./Modal";

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "dark",
  busy = false,
  error = "",
  onConfirm,
  onCancel,
}) {
  if (!open) return null;
  const isLight = variant === "light";

  return (
    <Modal
      title={title}
      size="sm"
      variant={variant}
      onClose={() => {
        if (!busy) onCancel();
      }}
      footer={
        <>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className={`px-4 py-2.5 rounded-lg border font-semibold transition cursor-pointer ${
              isLight
                ? "border-zinc-300 text-zinc-700 hover:bg-zinc-100"
                : "border-white/15 text-zinc-300 hover:bg-white/5"
            }`}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#D71920] hover:bg-[#b8141a] disabled:opacity-60 text-white font-semibold transition cursor-pointer"
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className={`leading-relaxed ${isLight ? "text-zinc-600" : "text-zinc-300"}`}>{message}</div>
      {error && <p role="alert" className="mt-3 text-[#D71920] font-semibold">{error}</p>}
    </Modal>
  );
}
