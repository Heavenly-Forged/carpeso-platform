import { useState } from "react";

/**
 * Renders the official CARPESO logo (/carpeso-logo.png) preserving natural aspect ratio,
 * colors, and contrast across dark and light themes.
 * Place your official logo file at: frontend/public/carpeso-logo.png
 */
export function BrandLogo({ variant = "dark", size = "md", showTagline = false }) {
  const [imgFailed, setImgFailed] = useState(false);

  const heightClass =
    size === "sm" ? "h-7" : size === "lg" ? "h-11" : "h-8";

  const textColor = variant === "light" ? "text-[#111113]" : "text-white";
  const subColor = variant === "light" ? "text-zinc-500" : "text-zinc-400";

  return (
    <div className="inline-flex items-center gap-3 select-none">
      {!imgFailed ? (
        <img
          src="/carpeso-logo.png"
          alt="CARPESO"
          onError={() => setImgFailed(true)}
          className={`${heightClass} w-auto object-contain block`}
        />
      ) : (
        <div className="inline-flex items-center gap-2.5">
          <span className="w-7 h-7 rounded bg-[#D71920] flex items-center justify-center font-display font-bold text-sm text-white">
            C
          </span>
          <span className={`font-display font-bold tracking-[0.16em] text-base ${textColor}`}>
            CAR<span className="text-[#D71920]">PESO</span>
          </span>
        </div>
      )}

      {showTagline && (
        <span
          className={`text-[10px] font-medium uppercase tracking-[0.2em] border-l pl-3 ${
            variant === "light" ? "border-zinc-300" : "border-white/15"
          } ${subColor}`}
        >
          Operations
        </span>
      )}
    </div>
  );
}
