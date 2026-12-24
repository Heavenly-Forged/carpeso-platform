import { Check, Circle } from "lucide-react";

export function evaluatePasswordStrength(password) {
  if (!password) {
    return { score: 0, label: "", color: "bg-white/10", textColor: "text-zinc-400", checks: [] };
  }

  const checks = [
    { label: "At least 8 characters", met: password.length >= 8 },
    { label: "Uppercase & lowercase letters", met: /[A-Z]/.test(password) && /[a-z]/.test(password) },
    { label: "At least one number", met: /\d/.test(password) },
    { label: "Special character (!@#$...)", met: /[^A-Za-z0-9]/.test(password) },
  ];

  const metCount = checks.filter((c) => c.met).length;

  if (metCount <= 1) {
    return { score: 1, label: "Weak", color: "bg-red-500", textColor: "text-red-400", checks };
  }
  if (metCount === 2) {
    return { score: 2, label: "Fair", color: "bg-amber-500", textColor: "text-amber-400", checks };
  }
  if (metCount === 3) {
    return { score: 3, label: "Good", color: "bg-sky-500", textColor: "text-sky-400", checks };
  }
  return { score: 4, label: "Strong", color: "bg-emerald-500", textColor: "text-emerald-400", checks };
}

export function PasswordStrengthMeter({ password }) {
  if (!password) return null;
  const { score, label, color, textColor, checks } = evaluatePasswordStrength(password);

  return (
    <div className="mt-2.5 space-y-2">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-zinc-400">Password strength</span>
        <span className={`font-semibold ${textColor}`}>{label}</span>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((segment) => (
          <div
            key={segment}
            className={`h-1 rounded-full transition-all duration-300 ${
              segment <= score ? color : "bg-white/10"
            }`}
          />
        ))}
      </div>

      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-0.5">
        {checks.map((c) => (
          <li
            key={c.label}
            className={`flex items-center gap-1.5 text-[11px] ${
              c.met ? "text-zinc-300" : "text-zinc-500"
            }`}
          >
            {c.met ? (
              <Check className="w-3 h-3 text-emerald-400 shrink-0" />
            ) : (
              <Circle className="w-2.5 h-2.5 text-zinc-600 shrink-0" />
            )}
            <span>{c.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
