import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Check } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export function SignOutOverlay() {
  const { signOutPhase } = useAuth();
  const navigate = useNavigate();
  const done = signOutPhase === "signed_out";

  // Swap the page underneath while the overlay covers it
  useEffect(() => {
    if (done) navigate("/", { replace: true });
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!signOutPhase) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[100] bg-[#0B0B0D] text-white flex flex-col items-center justify-center gap-4 p-6 text-center animate-fade-in"
    >
      {done ? (
        <div className="w-12 h-12 rounded-full bg-emerald-500 flex items-center justify-center animate-scale-in">
          <Check className="w-6 h-6 stroke-[3]" />
        </div>
      ) : (
        <div className="w-12 h-12 rounded-full border-2 border-[#D71920] border-t-transparent animate-spin" />
      )}
      <div key={signOutPhase} className="animate-page-enter">
        <div className="font-display text-xl font-bold">
          {done ? "You've been logged out" : "Logging you out..."}
        </div>
        <p className="text-xs text-zinc-400 mt-1.5">
          {done ? "Taking you back to the public showroom." : "Ending your session securely."}
        </p>
      </div>
    </div>
  );
}
