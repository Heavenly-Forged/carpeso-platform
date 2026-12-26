import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Download, FileSpreadsheet, Printer, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { BrandLogo } from "./BrandLogo";

/**
 * Reusable permission-gated report builder supporting:
 * - Date range filtering
 * - Status & secondary dimension (category/department) filtering
 * - Dynamic summary KPIs
 * - Clean CSV download
 * - Official CARPESO Print / Save-as-PDF layout
 */
export function ReportModal({
  open,
  onClose,
  title,
  subtitle,
  requiredPermission,
  rows = [],
  columns = [],
  dateAccessor,
  statusAccessor,
  statusOptions = [],
  categoryLabel = "Category",
  categoryAccessor,
  categoryOptions = [],
  buildSummary,
  filePrefix = "carpeso-report",
}) {
  const { user, hasPermission } = useAuth();
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const allowed = !requiredPermission || hasPermission(requiredPermission);

  const filteredRows = useMemo(() => {
    if (!allowed) return [];
    return rows.filter((row) => {
      if (dateAccessor && (dateFrom || dateTo)) {
        const rawDate = dateAccessor(row);
        if (rawDate) {
          const isoDay = String(rawDate).slice(0, 10);
          if (dateFrom && isoDay < dateFrom) return false;
          if (dateTo && isoDay > dateTo) return false;
        }
      }
      if (statusAccessor && statusFilter) {
        if (String(statusAccessor(row)) !== statusFilter) return false;
      }
      if (categoryAccessor && categoryFilter) {
        if (String(categoryAccessor(row)) !== categoryFilter) return false;
      }
      return true;
    });
  }, [allowed, rows, dateAccessor, dateFrom, dateTo, statusAccessor, statusFilter, categoryAccessor, categoryFilter]);

  const summaryItems = useMemo(() => {
    if (buildSummary) return buildSummary(filteredRows);
    return [{ label: "Total Records", value: String(filteredRows.length) }];
  }, [buildSummary, filteredRows]);

  if (!open) return null;

  function handleExportCsv() {
    if (!allowed) return;
    const header = columns.map((c) => `"${c.label.replace(/"/g, '""')}"`).join(",");
    const body = filteredRows
      .map((row) =>
        columns
          .map((col) => {
            const val = col.csvValue ? col.csvValue(row) : col.value(row);
            let str = val === null || val === undefined ? "" : String(val);
            // Stop spreadsheets running customer-entered text as a formula
            if (/^[=+@\t\r]|^-(?![\d.])/.test(str)) str = `'${str}`;
            return `"${str.replace(/"/g, '""')}"`;
          })
          .join(",")
      )
      .join("\n");

    const csv = `${header}\n${body}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `${filePrefix}-${stamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handlePrint() {
    window.print();
  }

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="report-shell fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-2 sm:p-4 animate-fade-in">
      <div className="bg-white text-zinc-900 rounded-xl w-full max-w-5xl max-h-[94dvh] flex flex-col shadow-2xl border border-zinc-200 overflow-hidden">
        {/* Top Controls Bar */}
        <div className="px-4 sm:px-6 py-4 bg-zinc-50 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#D71920]/10 text-[#D71920] flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-zinc-900">{title}</h3>
              {subtitle && <p className="text-xs text-zinc-500">{subtitle}</p>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {allowed && (
              <>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-white text-xs font-semibold transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close report"
              className="p-2 rounded-lg text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200/60 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!allowed ? (
          <div className="p-12 text-center space-y-2">
            <div className="text-sm font-bold text-[#D71920]">Access Restricted</div>
            <p className="text-xs text-zinc-500">
              Your current role does not have permission ({requiredPermission}) to generate this report.
            </p>
          </div>
        ) : (
          <>
            {/* Filter Controls */}
            <div className="px-4 sm:px-6 py-3.5 bg-white border-b border-zinc-200 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {dateAccessor && (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                      From Date
                    </label>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-zinc-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                      To Date
                    </label>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-zinc-900"
                    />
                  </div>
                </>
              )}

              {statusAccessor && statusOptions.length > 0 && (
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                    Status Filter
                  </label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 bg-white text-zinc-900"
                  >
                    <option value="">All Statuses</option>
                    {statusOptions.map((st) => (
                      <option key={st} value={st}>
                        {st.replaceAll("_", " ").toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {categoryAccessor && categoryOptions.length > 0 && (
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-500 mb-1">
                    {categoryLabel}
                  </label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 bg-white text-zinc-900"
                  >
                    <option value="">All {categoryLabel}s</option>
                    {categoryOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Printable Report Sheet */}
            <div id="carpeso-printable-report" className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 bg-white">
              {/* Official Document Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200">
                <div className="space-y-1">
                  <BrandLogo variant="light" size="sm" showSubtext />
                  <h4 className="font-display text-lg font-bold text-zinc-900 pt-1">{title}</h4>
                </div>
                <div className="text-[11px] text-zinc-500 sm:text-right font-mono space-y-0.5">
                  <div>Generated: {new Date().toLocaleString()}</div>
                  <div>Prepared by: {user?.full_name}</div>
                  <div>
                    Period: {dateFrom || "Beginning"} → {dateTo || "Present"}
                  </div>
                </div>
              </div>

              {/* KPI Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {summaryItems.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-lg bg-zinc-50 border border-zinc-200 p-3.5"
                  >
                    <div className="text-[11px] font-medium text-zinc-500">{item.label}</div>
                    <div className="text-base font-mono font-bold text-zinc-900 mt-1">
                      {item.value}
                    </div>
                  </div>
                ))}
              </div>

              {/* Data Table */}
              <div className="rounded-lg border border-zinc-200 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-zinc-100 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
                      {columns.map((col) => (
                        <th key={col.label} className="py-2.5 px-3.5">
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200">
                    {filteredRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={columns.length}
                          className="py-10 text-center text-zinc-400"
                        >
                          No records match the selected report filters.
                        </td>
                      </tr>
                    ) : (
                      filteredRows.map((row, idx) => (
                        <tr key={row.id || idx} className="hover:bg-zinc-50/70">
                          {columns.map((col) => (
                            <td key={col.label} className="py-2.5 px-3.5 text-zinc-800">
                              {col.value(row)}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
