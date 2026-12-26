import { useEffect, useRef } from "react";

/** Reload data when the user returns to the tab, so changes made in the other portal show up. */
export function useRefreshOnFocus(refresh) {
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });

  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === "visible") latest.current();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);
}
