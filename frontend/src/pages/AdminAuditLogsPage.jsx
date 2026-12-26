import { Fragment, useEffect, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { apiRequest } from "../services/api";
import { ResponsiveTable } from "../components/ResponsiveTable";

const ENTITY_TYPES = [
  "auth",
  "user",
  "role",
  "employee",
  "reservation",
  "appointment",
  "part_order",
  "purchase_progress",
  "payment_submission",
  "ledger_entry",
  "vehicle",
  "part",
  "leave_request",
  "attendance_log",
];

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function fetchLogs() {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (actionFilter.trim()) params.set("action", actionFilter.trim());
      if (entityFilter) params.set("entity_type", entityFilter);
      const data = await apiRequest(`/admin/audit-logs?${params.toString()}`);
      setLogs(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchLogs();
  }, [entityFilter]);

  function handleFilterSubmit(e) {
    e.preventDefault();
    fetchLogs();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black uppercase tracking-tight">System Audit Logs</h2>
          <p className="text-xs text-[#858585]">
            Immutable trail of authentication, RBAC changes, and sensitive operational events.
          </p>
        </div>

        <button
          onClick={fetchLogs}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#111111] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-3 bg-[#D71920]/10 border border-[#D71920] text-xs text-[#D71920]">
          {error}
        </div>
      )}

      <div className="bg-white border border-black/10">
        <div className="p-4 border-b border-black/10 flex flex-col sm:flex-row gap-3 justify-between">
          <form onSubmit={handleFilterSubmit} className="flex gap-2 flex-1 max-w-md">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#858585] absolute left-3 top-2.5" />
              <input
                type="text"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                placeholder="Filter by action (e.g. LOGIN, EMPLOYEE)..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-black/15 focus:outline-none focus:border-[#D71920]"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-[#111111] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Filter
            </button>
          </form>

          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-[#F2F2F2] border border-black/15"
          >
            <option value="">All Entity Types</option>
            {ENTITY_TYPES.map((type) => (
              <option key={type} value={type}>
                {type.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <ResponsiveTable>
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-black/10 text-[11px] uppercase tracking-wider text-[#858585]">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Entity</th>
                <th className="py-3 px-4">IP</th>
                <th className="py-3 px-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#858585]">
                    Loading audit logs...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#858585]">
                    No audit records found.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const hasPayload = log.before_state || log.after_state;
                  const isExpanded = expandedId === log.id;
                  return (
                    <Fragment key={log.id}>
                      <tr className="hover:bg-[#F2F2F2]/50">
                        <td className="py-3 px-4 font-mono text-[11px] text-[#858585] whitespace-nowrap">
                          {new Date(log.created_at).toLocaleString()}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 font-mono text-[11px] font-bold ${
                              log.action.includes("FAILED")
                                ? "bg-red-100 text-[#D71920]"
                                : "bg-[#111111] text-white"
                            }`}
                          >
                            {log.action}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold">{log.actor_name}</div>
                          {log.actor_email && (
                            <div className="text-[11px] text-[#858585] font-mono">
                              {log.actor_email}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px]">
                          {log.entity_type}
                          {log.entity_id ? `:${log.entity_id.slice(0, 8)}` : ""}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-[#858585]">
                          {log.ip_address || "-"}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {hasPayload ? (
                            <button
                              onClick={() => setExpandedId(isExpanded ? null : log.id)}
                              className="px-2.5 py-1 bg-[#F2F2F2] hover:bg-black hover:text-white border border-black/15 text-[11px] uppercase cursor-pointer"
                            >
                              {isExpanded ? "Hide JSON" : "Inspect"}
                            </button>
                          ) : (
                            <span className="text-[#858585]">—</span>
                          )}
                        </td>
                      </tr>
                      {isExpanded && hasPayload && (
                        <tr className="bg-[#111111] text-white">
                          <td colSpan={6} className="p-4">
                            <div className="grid md:grid-cols-2 gap-4 font-mono text-[11px]">
                              <div>
                                <div className="text-[#858585] uppercase mb-1">Before State</div>
                                <pre className="bg-[#1C1C1C] p-3 overflow-x-auto">
                                  {JSON.stringify(log.before_state, null, 2)}
                                </pre>
                              </div>
                              <div>
                                <div className="text-[#858585] uppercase mb-1">After State</div>
                                <pre className="bg-[#1C1C1C] p-3 overflow-x-auto">
                                  {JSON.stringify(log.after_state, null, 2)}
                                </pre>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </ResponsiveTable>
        </div>
      </div>
    </div>
  );
}
