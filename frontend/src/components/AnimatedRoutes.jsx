import { useEffect, useState } from "react";
import { Routes, useLocation, useNavigationType } from "react-router-dom";

const LEAVE_MS = 130;

/** Fades the current page out before the next one enters, instead of swapping instantly. */
export function AnimatedRoutes({ children }) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const [shown, setShown] = useState(location);
  // Redirects switch at once: keeping a redirecting page mounted would make it redirect again
  if (navigationType === "REPLACE" && shown !== location) setShown(location);
  const leaving = navigationType !== "REPLACE" && location.pathname !== shown.pathname;

  useEffect(() => {
    if (!leaving) return undefined;
    const timer = setTimeout(() => {
      setShown(location);
      if (navigationType !== "POP") window.scrollTo(0, 0);
    }, LEAVE_MS);
    return () => clearTimeout(timer);
  }, [leaving, location, navigationType]);

  return (
    <div className={leaving ? "is-leaving" : undefined}>
      {leaving && <div className="route-progress" aria-hidden="true" />}
      {/* Query and hash changes on the same page apply at once, without a transition */}
      <Routes location={leaving ? shown : location}>{children}</Routes>
    </div>
  );
}
