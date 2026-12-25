export function BrandLogo({ variant = "dark", size = "md", showSubtext = false }) {
  const isLight = variant === "light";

  const iconSizes = {
    sm: "w-6 h-6",
    md: "w-8 h-8",
    lg: "w-10 h-10",
  };

  const textSizes = {
    sm: "text-sm",
    md: "text-lg",
    lg: "text-2xl",
  };

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <img
        src="/carpeso-logo.png"
        alt="CARPESO emblem"
        className={`${iconSizes[size] || iconSizes.md} rounded-md object-contain shrink-0`}
      />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-[0.18em] ${
            textSizes[size] || textSizes.md
          } ${isLight ? "text-zinc-950" : "text-white"}`}
        >
          CARPESO
        </span>
        {showSubtext && (
          <span
            className={`text-[9px] font-mono uppercase tracking-[0.22em] mt-1 ${
              isLight ? "text-zinc-500" : "text-zinc-400"
            }`}
          >
            Motors & Parts
          </span>
        )}
      </span>
    </span>
  );
}
