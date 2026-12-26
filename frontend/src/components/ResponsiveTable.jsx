import { useLayoutEffect, useRef } from "react";

const PHONE_WIDTH = 767;

/**
 * A normal table while all its columns fit; otherwise each row becomes a card, so no column
 * (usually the actions) ends up out of view. See .responsive-table in index.css.
 * Column headings are copied onto the cells so the cards stay labelled.
 */
export function ResponsiveTable({ children, className = "w-full text-left border-collapse text-xs" }) {
  const ref = useRef(null);

  function fit() {
    const table = ref.current;
    if (!table) return;
    // Always measured as a table, so the result does not depend on the current layout
    delete table.dataset.cards;
    const fits = table.offsetWidth <= table.parentElement.clientWidth + 1;
    if (window.innerWidth <= PHONE_WIDTH || !fits) table.dataset.cards = "";
  }

  useLayoutEffect(() => {
    const labels = [...ref.current.querySelectorAll("thead th")].map((th) => th.textContent.trim());
    ref.current.querySelectorAll("tbody tr").forEach((row) => {
      [...row.children].forEach((cell, i) => {
        if (cell.colSpan === 1) cell.dataset.label = labels[i] || "";
      });
    });
    fit();
  });

  useLayoutEffect(() => {
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  return (
    <table ref={ref} className={`responsive-table ${className}`}>
      {children}
    </table>
  );
}
