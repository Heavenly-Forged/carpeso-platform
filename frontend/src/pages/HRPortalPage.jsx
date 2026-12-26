import { useEffect, useState } from "react";
import { Check, Clock, FileSpreadsheet, Plus, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import { ResponsiveTable } from "../components/ResponsiveTable";
import { ReportModal } from "../components/ReportModal";

export function HRPortalPage() {
  const { hasPermission } = useAuth();
  const isHRAdmin = hasPermission("hr:manage");

  const [tab, setTab] = useState("my_hr");
  const [profile, setProfile] = useState(null);
  const [myAttendance, setMyAttendance] = useState([]);
  const [myLeaves, setMyLeaves] = useState([]);

  const [departments, setDepartments] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [allAttendance, setAllAttendance] = useState([]);
  const [allLeaves, setAllLeaves] = useState([]);

  const [shiftNote, setShiftNote] = useState("");
  const [banner, setBanner] = useState({ type: "", text: "" });
  const [reportOpen, setReportOpen] = useState(false);

  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveType, setLeaveType] = useState("vacation");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");

  const [editEmp, setEditEmp] = useState(null);
  const [empDept, setEmpDept] = useState("");
  const [empTitle, setEmpTitle] = useState("");
  const [empStatus, setEmpStatus] = useState("active");
  const [empBalance, setEmpBalance] = useState("15");

  async function loadAll() {
    try {
      const [profData, attData, lveData] = await Promise.all([
        apiRequest("/hr/me/profile"),
        apiRequest("/hr/me/attendance"),
        apiRequest("/hr/me/leaves"),
      ]);
      setProfile(profData);
      setMyAttendance(attData);
      setMyLeaves(lveData);

      if (isHRAdmin) {
        const [emps, allAtt, allLve, depts] = await Promise.all([
          apiRequest("/hr/manage/employees"),
          apiRequest("/hr/manage/attendance"),
          apiRequest("/hr/manage/leaves"),
          apiRequest("/hr/manage/departments"),
        ]);
        setDepartments(depts);
        setAllEmployees(emps);
        setAllAttendance(allAtt);
        setAllLeaves(allLve);
      }
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  useEffect(() => {
    loadAll();
  }, [isHRAdmin]);

  const activeShift = myAttendance.find((a) => !a.clock_out);

  async function handleClockAction(action) {
    try {
      await apiRequest(`/hr/me/${action}`, {
        method: "POST",
        body: JSON.stringify({ notes: shiftNote || null }),
      });
      setShiftNote("");
      setBanner({
        type: "success",
        text: action === "clock-in" ? "Clocked in successfully." : "Clocked out and hours logged.",
      });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function handleSubmitLeave(e) {
    e.preventDefault();
    try {
      await apiRequest("/hr/me/leaves", {
        method: "POST",
        body: JSON.stringify({
          leave_type: leaveType,
          start_date: startDate,
          end_date: endDate,
          reason,
        }),
      });
      setShowLeaveModal(false);
      setStartDate("");
      setEndDate("");
      setReason("");
      setBanner({ type: "success", text: "Leave request submitted to HR." });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function handleCancelLeave(id) {
    try {
      await apiRequest(`/hr/me/leaves/${id}/cancel`, { method: "POST" });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function handleReviewLeave(id, status) {
    try {
      await apiRequest(`/hr/manage/leaves/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setBanner({ type: "success", text: `Leave request ${status}.` });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  function openEditEmployee(emp) {
    setEditEmp(emp);
    setEmpDept(emp.department);
    setEmpTitle(emp.job_title);
    setEmpStatus(emp.employment_status);
    setEmpBalance(String(emp.leave_balance_days));
  }

  async function handleSaveEmployee(e) {
    e.preventDefault();
    if (!editEmp) return;
    try {
      await apiRequest(`/hr/manage/employees/${editEmp.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          department: empDept,
          job_title: empTitle,
          employment_status: empStatus,
          leave_balance_days: Number(empBalance),
        }),
      });
      setEditEmp(null);
      setBanner({ type: "success", text: "Employee profile updated." });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold tracking-tight">
            {isHRAdmin ? "HRIS & Shared Employee Portal" : "My HR & Attendance Portal"}
          </h2>
          <p className="text-xs text-zinc-500">
            Daily time clock, leave management, and employee directory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isHRAdmin && tab !== "my_hr" && (
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#D71920]" />
              Generate HR Report
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowLeaveModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-white text-xs font-semibold transition cursor-pointer"
          >
            <Plus className="w-4 h-4" /> File Leave Request
          </button>
        </div>
      </div>

      {profile && (
        <div className="rounded-xl bg-[#111114] text-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono text-[#D71920] font-semibold">
              {profile.employee_code} · {profile.department}
            </div>
            <div className="font-display text-lg font-bold">{profile.full_name}</div>
            <div className="text-xs text-zinc-400">
              {profile.job_title} · Paid Leave Credits:{" "}
              <strong className="text-white">{profile.leave_balance_days} days</strong>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 text-xs">
            <input
              value={shiftNote}
              onChange={(e) => setShiftNote(e.target.value)}
              placeholder="Optional shift note..."
              className="rounded-lg bg-[#1B1B20] border border-white/15 px-3.5 py-2 text-white placeholder:text-zinc-500"
            />
            {!activeShift ? (
              <button
                type="button"
                onClick={() => handleClockAction("clock-in")}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 font-semibold transition cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" /> Clock In
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleClockAction("clock-out")}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#D71920] hover:bg-[#b8141a] font-semibold transition cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" /> Clock Out (In since{" "}
                {new Date(activeShift.clock_in).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                )
              </button>
            )}
          </div>
        </div>
      )}

      {banner.text && (
        <div
          className={`p-3.5 rounded-lg text-xs border flex justify-between items-center ${
            banner.type === "error"
              ? "bg-red-50 border-red-300 text-red-800"
              : "bg-emerald-50 border-emerald-300 text-emerald-900"
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner({ type: "", text: "" })} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("my_hr")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
            tab === "my_hr" ? "bg-zinc-900 text-white border-zinc-900" : "bg-white text-zinc-700 border-zinc-200"
          }`}
        >
          My Attendance & Leaves
        </button>

        {isHRAdmin && (
          <>
            <button
              type="button"
              onClick={() => setTab("hr_leaves")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                tab === "hr_leaves" ? "bg-zinc-900 text-white border-zinc-900" : "bg-white text-zinc-700 border-zinc-200"
              }`}
            >
              HR Leave Approvals ({allLeaves.filter((l) => l.status === "pending").length} pending)
            </button>
            <button
              type="button"
              onClick={() => setTab("hr_attendance")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                tab === "hr_attendance" ? "bg-zinc-900 text-white border-zinc-900" : "bg-white text-zinc-700 border-zinc-200"
              }`}
            >
              Company Attendance ({allAttendance.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("hr_directory")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                tab === "hr_directory" ? "bg-zinc-900 text-white border-zinc-900" : "bg-white text-zinc-700 border-zinc-200"
              }`}
            >
              Employee Directory ({allEmployees.length})
            </button>
          </>
        )}
      </div>

      {tab === "my_hr" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-zinc-200 overflow-x-auto">
            <div className="px-4 py-3 bg-zinc-50 border-b border-zinc-200 text-xs font-bold">
              My Daily Time Record ({myAttendance.length})
            </div>
            <ResponsiveTable>
              <thead>
                <tr className="border-b border-zinc-200 text-[11px] font-semibold uppercase text-zinc-500">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">In</th>
                  <th className="py-2.5 px-4">Out</th>
                  <th className="py-2.5 px-4">Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {myAttendance.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-6 text-center text-zinc-400">
                      No attendance logs yet. Click Clock In above to start your shift.
                    </td>
                  </tr>
                ) : (
                  myAttendance.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 px-4 font-mono">{a.work_date}</td>
                      <td className="py-2.5 px-4">
                        {new Date(a.clock_in).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td className="py-2.5 px-4">
                        {a.clock_out
                          ? new Date(a.clock_out).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
                          : "Active"}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-bold">
                        {a.total_hours ? `${a.total_hours} hrs` : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </ResponsiveTable>
          </div>

          <div className="bg-white rounded-xl border border-zinc-200 overflow-x-auto">
            <div className="px-4 py-3 bg-zinc-50 border-b border-zinc-200 text-xs font-bold">
              My Leave Requests ({myLeaves.length})
            </div>
            <ResponsiveTable>
              <thead>
                <tr className="border-b border-zinc-200 text-[11px] font-semibold uppercase text-zinc-500">
                  <th className="py-2.5 px-4">Ref / Type</th>
                  <th className="py-2.5 px-4">Dates</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {myLeaves.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-6 text-center text-zinc-400">
                      No leave requests filed yet.
                    </td>
                  </tr>
                ) : (
                  myLeaves.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2.5 px-4">
                        <div className="font-mono font-bold text-[#D71920]">{l.reference_code}</div>
                        <div className="uppercase text-[11px]">
                          {l.leave_type} ({l.days_count}d)
                        </div>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px]">
                        {l.start_date} → {l.end_date}
                      </td>
                      <td className="py-2.5 px-4 uppercase font-bold text-[11px]">{l.status}</td>
                      <td className="py-2.5 px-4 text-right">
                        {l.status === "pending" && (
                          <button
                            type="button"
                            onClick={() => handleCancelLeave(l.id)}
                            className="px-2.5 py-1 rounded border border-zinc-300 text-[11px] cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </ResponsiveTable>
          </div>
        </div>
      )}

      {isHRAdmin && tab === "hr_leaves" && (
        <div className="bg-white rounded-xl border border-zinc-200 overflow-x-auto">
          <ResponsiveTable>
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Ref #</th>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Type / Dates</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {allLeaves.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 px-4 font-mono font-bold text-[#D71920]">{l.reference_code}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold">{l.employee_name}</div>
                    <div className="text-[11px] text-zinc-500">
                      {l.employee_code} · {l.department}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="uppercase font-semibold">
                      {l.leave_type} ({l.days_count} days)
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {l.start_date} to {l.end_date}
                    </div>
                  </td>
                  <td className="py-3 px-4 max-w-xs">{l.reason}</td>
                  <td className="py-3 px-4 uppercase font-bold text-[11px]">{l.status}</td>
                  <td className="py-3 px-4 text-right">
                    {l.status === "pending" ? (
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleReviewLeave(l.id, "approved")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReviewLeave(l.id, "rejected")}
                          className="px-2.5 py-1 rounded bg-[#D71920] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-zinc-400">
                        {l.reviewer_name ? `By ${l.reviewer_name}` : "—"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
        </div>
      )}

      {isHRAdmin && tab === "hr_attendance" && (
        <div className="bg-white rounded-xl border border-zinc-200 overflow-x-auto">
          <ResponsiveTable>
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Clock In</th>
                <th className="py-3 px-4">Clock Out</th>
                <th className="py-3 px-4">Total Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {allAttendance.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 px-4 font-mono">{a.work_date}</td>
                  <td className="py-3 px-4 font-semibold">{a.employee_name}</td>
                  <td className="py-3 px-4">{a.department}</td>
                  <td className="py-3 px-4">{new Date(a.clock_in).toLocaleTimeString()}</td>
                  <td className="py-3 px-4">
                    {a.clock_out ? new Date(a.clock_out).toLocaleTimeString() : "On Shift"}
                  </td>
                  <td className="py-3 px-4 font-mono font-bold">
                    {a.total_hours ? `${a.total_hours} hrs` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
        </div>
      )}

      {isHRAdmin && tab === "hr_directory" && (
        <div className="bg-white rounded-xl border border-zinc-200 overflow-x-auto">
          <ResponsiveTable>
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <th className="py-3 px-4">Emp Code</th>
                <th className="py-3 px-4">Name & Roles</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Job Title</th>
                <th className="py-3 px-4">Leave Balance</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {allEmployees.map((emp) => (
                <tr key={emp.id}>
                  <td className="py-3 px-4 font-mono font-bold text-[#D71920]">{emp.employee_code}</td>
                  <td className="py-3 px-4">
                    <div className="font-semibold">{emp.full_name}</div>
                    <div className="text-[11px] text-zinc-500">{emp.roles.join(", ")}</div>
                  </td>
                  <td className="py-3 px-4">{emp.department}</td>
                  <td className="py-3 px-4">{emp.job_title}</td>
                  <td className="py-3 px-4 font-mono font-bold">{emp.leave_balance_days} days</td>
                  <td className="py-3 px-4 uppercase font-semibold text-[11px]">
                    {emp.employment_status}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => openEditEmployee(emp)}
                      className="px-3 py-1 rounded-md border border-zinc-300 hover:border-[#D71920] text-[11px] font-semibold cursor-pointer"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </ResponsiveTable>
        </div>
      )}

      {/* File Leave Modal */}
      {showLeaveModal && (
        <div className="modal-backdrop fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="modal-panel bg-white rounded-xl w-full max-w-md border border-zinc-200 p-6 text-xs shadow-2xl">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-zinc-200">
              <h3 className="font-display text-sm font-bold">File Leave Request</h3>
              <button type="button" onClick={() => setShowLeaveModal(false)} className="cursor-pointer text-zinc-400 hover:text-zinc-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitLeave} className="space-y-3">
              <div>
                <label className="block font-semibold text-zinc-600 mb-1">Leave Type</label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 bg-white"
                >
                  <option value="vacation">Vacation Leave (Paid)</option>
                  <option value="sick">Sick Leave (Paid)</option>
                  <option value="emergency">Emergency Leave (Paid)</option>
                  <option value="unpaid">Unpaid Leave</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-zinc-600 mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-zinc-600 mb-1">End Date *</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-zinc-600 mb-1">Reason *</label>
                <textarea
                  rows={3}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-[#D71920] text-white font-bold uppercase tracking-wider cursor-pointer"
              >
                Submit Leave Request
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Employee Modal */}
      {editEmp && (
        <div className="modal-backdrop fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="modal-panel bg-white rounded-xl w-full max-w-md border border-zinc-200 p-6 text-xs shadow-2xl">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-zinc-200">
              <h3 className="font-display text-sm font-bold">
                Edit Employee — {editEmp.employee_code}
              </h3>
              <button type="button" onClick={() => setEditEmp(null)} className="cursor-pointer text-zinc-400 hover:text-zinc-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEmployee} className="space-y-3">
              <div>
                <label className="block font-semibold text-zinc-600 mb-1">Department</label>
                <select
                  value={empDept}
                  onChange={(e) => setEmpDept(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 bg-white"
                >
                  {["Unassigned", ...departments].map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-zinc-600 mb-1">Job Title</label>
                <input
                  required
                  value={empTitle}
                  onChange={(e) => setEmpTitle(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-zinc-600 mb-1">Status</label>
                  <select
                    value={empStatus}
                    onChange={(e) => setEmpStatus(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 bg-white"
                  >
                    <option value="active">Active</option>
                    <option value="on_leave">On Leave</option>
                    <option value="terminated">Terminated</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-zinc-600 mb-1">Leave Balance (Days)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    required
                    value={empBalance}
                    onChange={(e) => setEmpBalance(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-lg bg-zinc-900 text-white font-bold uppercase tracking-wider cursor-pointer"
              >
                Save Employee Record
              </button>
            </form>
          </div>
        </div>
      )}

      {/* HR Reports (strictly gated by hr:manage) */}
      {isHRAdmin && tab === "hr_attendance" && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title="Employee Daily Time & Attendance Report"
          subtitle="Confidential staff clock-in/clock-out logs and total rendered hours."
          requiredPermission="hr:manage"
          rows={allAttendance}
          filePrefix="carpeso-attendance-dtr"
          dateAccessor={(a) => a.work_date}
          categoryLabel="Department"
          categoryAccessor={(a) => a.department}
          categoryOptions={[...new Set(allAttendance.map((a) => a.department).filter(Boolean))]}
          buildSummary={(items) => {
            const hrs = items.reduce((s, a) => s + Number(a.total_hours || 0), 0);
            const openShifts = items.filter((a) => !a.clock_out).length;
            return [
              { label: "Total Logs", value: String(items.length) },
              { label: "Active Shifts", value: String(openShifts) },
              { label: "Rendered Hours", value: `${hrs.toFixed(2)} hrs` },
            ];
          }}
          columns={[
            { label: "Work Date", value: (a) => a.work_date },
            { label: "Emp Code", value: (a) => a.employee_code },
            { label: "Employee", value: (a) => a.employee_name },
            { label: "Department", value: (a) => a.department },
            { label: "Clock In", value: (a) => new Date(a.clock_in).toLocaleTimeString() },
            {
              label: "Clock Out",
              value: (a) => (a.clock_out ? new Date(a.clock_out).toLocaleTimeString() : "Active"),
            },
            { label: "Hours", value: (a) => (a.total_hours ? `${a.total_hours} hrs` : "—") },
          ]}
        />
      )}

      {isHRAdmin && tab === "hr_leaves" && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title="Employee Leave Requests & Balances Report"
          subtitle="Confidential HR leave filings, approvals, and days deducted."
          requiredPermission="hr:manage"
          rows={allLeaves}
          filePrefix="carpeso-leave-records"
          dateAccessor={(l) => l.start_date}
          statusAccessor={(l) => l.status}
          statusOptions={["pending", "approved", "rejected", "cancelled"]}
          categoryLabel="Department"
          categoryAccessor={(l) => l.department}
          categoryOptions={[...new Set(allLeaves.map((l) => l.department).filter(Boolean))]}
          columns={[
            { label: "Reference", value: (l) => l.reference_code },
            { label: "Employee", value: (l) => l.employee_name },
            { label: "Department", value: (l) => l.department },
            { label: "Type", value: (l) => l.leave_type.toUpperCase() },
            { label: "Period", value: (l) => `${l.start_date} → ${l.end_date}` },
            { label: "Days", value: (l) => l.days_count },
            { label: "Status", value: (l) => l.status.toUpperCase() },
          ]}
        />
      )}

      {isHRAdmin && tab === "hr_directory" && (
        <ReportModal
          open={reportOpen}
          onClose={() => setReportOpen(false)}
          title="Employee Roster & Leave Credits Report"
          subtitle="Active personnel directory, department assignments, and remaining leave credits."
          requiredPermission="hr:manage"
          rows={allEmployees}
          filePrefix="carpeso-employee-roster"
          statusAccessor={(e) => e.employment_status}
          statusOptions={["active", "on_leave", "terminated"]}
          categoryLabel="Department"
          categoryAccessor={(e) => e.department}
          categoryOptions={[...new Set(allEmployees.map((e) => e.department).filter(Boolean))]}
          columns={[
            { label: "Emp Code", value: (e) => e.employee_code },
            { label: "Full Name", value: (e) => e.full_name },
            { label: "Department", value: (e) => e.department },
            { label: "Job Title", value: (e) => e.job_title },
            { label: "Leave Balance", value: (e) => `${e.leave_balance_days} days` },
            { label: "Status", value: (e) => e.employment_status.toUpperCase() },
          ]}
        />
      )}
    </div>
  );
}
