import { Check } from "lucide-react";

export function ProgressTracker({ stages = [], variant = "dark" }) {
  if (!stages || stages.length === 0) return null;

  const isLight = variant === "light";
  const completedCount = stages.filter((s) => s.status === "completed").length;
  const activeCount = stages.filter((s) => s.status === "in_progress").length;
  const percent = Math.round(((completedCount + activeCount * 0.5) / stages.length) * 100);

  return (
    <div className="mt-4 pt-4 border-t border-current/10 space-y-3.5">
      {/* Header & overall progress bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className={`font-semibold uppercase tracking-wider ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
            Progress ({completedCount} of {stages.length} steps)
          </span>
          <span className="font-mono font-semibold text-[#D71920]">{percent}%</span>
        </div>

        <div className={`h-1.5 w-full rounded-full overflow-hidden ${isLight ? "bg-zinc-200" : "bg-white/10"}`}>
          <div
            className="h-full bg-gradient-to-r from-[#D71920] to-emerald-500 rounded-full transition-all duration-500 ease-out"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {/* Vertical stepper */}
      <div className="relative space-y-2.5 pl-1">
        {stages.map((s, idx) => {
          const isDone = s.status === "completed";
          const isActive = s.status === "in_progress";
          const isLast = idx === stages.length - 1;

          return (
            <div key={s.id} className="relative flex items-start gap-3">
              {!isLast && (
                <span
                  className={`absolute left-[9px] top-5 bottom-[-10px] w-[1.5px] ${
                    isDone
                      ? "bg-emerald-500/60"
                      : isLight
                      ? "bg-zinc-200"
                      : "bg-white/10"
                  }`}
                />
              )}

              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono font-bold shrink-0 mt-0.5 transition-colors ${
                  isDone
                    ? "bg-emerald-500 text-white"
                    : isActive
                    ? "bg-amber-500 text-black ring-4 ring-amber-500/20"
                    : isLight
                    ? "bg-zinc-200 text-zinc-500"
                    : "bg-white/10 text-zinc-400"
                }`}
              >
                {isDone ? <Check className="w-3 h-3 stroke-[2.5]" /> : s.step_order}
              </span>

              <div className="flex-1 min-w-0 flex items-start justify-between gap-2">
                <div>
                  <div
                    className={`text-xs leading-snug ${
                      isDone
                        ? isLight
                          ? "text-zinc-900 font-semibold"
                          : "text-white font-semibold"
                        : isActive
                        ? isLight
                          ? "text-zinc-900 font-medium"
                          : "text-zinc-200 font-medium"
                        : isLight
                        ? "text-zinc-500"
                        : "text-zinc-400"
                    }`}
                  >
                    {s.stage_label}
                  </div>
                  {s.notes && (
                    <div className={`text-[11px] mt-0.5 ${isLight ? "text-zinc-500" : "text-zinc-400"}`}>
                      {s.notes}
                    </div>
                  )}
                </div>

                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider shrink-0 ${
                    isDone
                      ? isLight
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-emerald-500/15 text-emerald-300"
                      : isActive
                      ? isLight
                        ? "bg-amber-100 text-amber-800"
                        : "bg-amber-500/15 text-amber-300"
                      : isLight
                      ? "bg-zinc-100 text-zinc-500"
                      : "bg-white/5 text-zinc-500"
                  }`}
                >
                  {s.status.replaceAll("_", " ")}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
