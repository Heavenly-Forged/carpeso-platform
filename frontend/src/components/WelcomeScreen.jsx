import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

/** Shown once, right after a customer confirms their email. They choose when to move on. */
export function WelcomeScreen({ user, onContinue }) {
  const { state } = useLocation();
  const heading = useRef(null);
  const firstName = user.full_name.trim().split(/\s+/)[0];
  const returning = state?.from && state.from !== "/" && !state.from.startsWith("/manage");

  // Screen readers announce the welcome instead of staying on the removed code field
  useEffect(() => heading.current?.focus(), []);

  return (
    <div className="min-h-screen bg-[#0D0D0F] text-white flex flex-col items-center justify-center px-6 py-10 text-center overflow-hidden">
      <div className="w-full max-w-md">
        <div className="relative w-24 h-24 mx-auto mb-8" aria-hidden="true">
          <span className="welcome-ring" />
          <span className="welcome-ring welcome-ring-late" />
          <div className="welcome-badge relative w-24 h-24 rounded-full bg-emerald-500 flex items-center justify-center">
            <svg viewBox="0 0 24 24" fill="none" className="w-12 h-12">
              <path
                className="welcome-check"
                d="M5 12.5l4.5 4.5L19 7.5"
                pathLength="1"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        <div className="welcome-rise" style={{ animationDelay: "0.55s" }}>
          <p className="text-sm font-semibold text-emerald-400">Email verified</p>
          <h1
            ref={heading}
            tabIndex={-1}
            className="font-display text-3xl sm:text-4xl font-bold tracking-tight mt-2 break-words focus:outline-none"
          >
            Welcome to CARPESO, {firstName}!
          </h1>
        </div>

        <p
          className="welcome-rise text-sm text-zinc-400 mt-3 leading-relaxed"
          style={{ animationDelay: "0.7s" }}
        >
          Your account is ready. You can now reserve vehicles, book test drives, and order genuine parts.
        </p>

        <div className="welcome-rise mt-8" style={{ animationDelay: "0.85s" }}>
          <button
            type="button"
            onClick={onContinue}
            className="w-full sm:w-auto sm:min-w-64 px-8 py-3.5 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-sm font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {returning ? "Continue where you left off" : "Explore the showroom"}
            <ArrowRight className="w-4 h-4" />
          </button>
          <div className="mt-10 flex justify-center opacity-60">
            <BrandLogo variant="dark" size="sm" />
          </div>
        </div>
      </div>
    </div>
  );
}
