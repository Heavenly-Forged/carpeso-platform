import { useEffect, useState } from "react";
import { Check, Clock, Plus, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

export function HRPortalPage() {
  const { hasPermission } = useAuth();
  const isHRAdmin = hasPermission("hr:manage");

  const [tab, setTab] = useState("my_hr");
  const [profile, setProfile] = useState(null);
  const [myAttendance, setMyAttendance] = useState([]);
  const [myLeaves, setMyLeaves] = useState([]);

  // HR Admin datasets
  const [allEmployees, setAllEmployees] = useState([]);
  const [allAttendance, setAllAttendance] = useState([]);
  const [allLeaves, setAllLeaves] = useState([]);

  const [shiftNote, setShiftNote] = useState("");
  const [banner, setBanner] = useState({ type: "", text: "" });

  // Leave request modal
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveType, setLeaveType] = useState("vacation");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");

  // Edit employee modal (HR Admin)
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
        const [emps, allAtt, allLve] = await Promise.all([
          apiRequest("/hr/manage/employees").catch(() => []),
          apiRequest("/hr/manage/attendance").catch(() => []),
          apiRequest("/hr/manage/leaves").catch(() => []),
        ]);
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
          <h2 className="text-xl font-black uppercase tracking-tight">
            {isHRAdmin ? "HRIS & Shared Employee Portal" : "My HR & Attendance Portal"}
          </h2>
          <p className="text-xs text-[#858585]">
            Daily time clock, leave management, and employee directory.
          </p>
        </div>

        <button
          onClick={() => setShowLeaveModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#D71920] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
        >
          <Plus className="w-4 h-4" /> File Leave Request
        </button>
      </div>

      {profile && (
        <div className="bg-[#111111] text-white p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono text-[#D71920] font-bold">
              {profile.employee_code} · {profile.department}
            </div>
            <div className="text-lg font-black uppercase">{profile.full_name}</div>
            <div className="text-xs text-[#858585]">
              {profile.job_title} · Paid Leave Credits:{" "}
              <strong className="text-white">{profile.leave_balance_days} days</strong>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 text-xs">
            <input
              value={shiftNote}
              onChange={(e) => setShiftNote(e.target.value)}
              placeholder="Optional shift note..."
              className="bg-[#1C1C1C] border border-white/15 px-3 py-2 text-white"
            />
            {!activeShift ? (
              <button
                onClick={() => handleClockAction("clock-in")}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 font-bold uppercase tracking-wider cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" /> Clock In
              </button>
            ) : (
              <button
                onClick={() => handleClockAction("clock-out")}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#D71920] hover:bg-[#b5141a] font-bold uppercase tracking-wider cursor-pointer"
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
          className={`p-3 text-xs border flex justify-between ${
            banner.type === "error"
              ? "bg-[#D71920]/10 border-[#D71920] text-[#D71920]"
              : "bg-emerald-50 border-emerald-600 text-emerald-900"
          }`}
        >
          <span>{banner.text}</span>
          <button onClick={() => setBanner({ type: "", text: "" })} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setTab("my_hr")}
          className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
            tab === "my_hr"
              ? "bg-[#111111] text-white border-[#111111]"
              : "bg-white text-[#111111] border-black/15"
          }`}
        >
          My Attendance & Leaves
        </button>

        {isHRAdmin && (
          <>
            <button
              onClick={() => setTab("hr_leaves")}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                tab === "hr_leaves"
                  ? "bg-[#111111] text-white border-[#111111]"
                  : "bg-white text-[#111111] border-black/15"
              }`}
            >
              HR Leave Approvals ({allLeaves.filter((l) => l.status === "pending").length} pending)
            </button>
            <button
              onClick={() => setTab("hr_attendance")}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                tab === "hr_attendance"
                  ? "bg-[#111111] text-white border-[#111111]"
                  : "bg-white text-[#111111] border-black/15"
              }`}
            >
              Company Attendance ({allAttendance.length})
            </button>
            <button
              onClick={() => setTab("hr_directory")}
              className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border cursor-pointer ${
                tab === "hr_directory"
                  ? "bg-[#111111] text-white border-[#111111]"
                  : "bg-white text-[#111111] border-black/15"
              }`}
            >
              Employee Directory ({allEmployees.length})
            </button>
          </>
        )}
      </div>

      {/* TAB 1: Personal Attendance & Leaves */}
      {tab === "my_hr" && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white border border-black/10 overflow-x-auto">
            <div className="px-4 py-3 bg-[#F2F2F2] border-b border-black/10 text-xs font-black uppercase">
              My Daily Time Record ({myAttendance.length})
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/10 text-[11px] uppercase text-[#858585]">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">In</th>
                  <th className="py-2.5 px-4">Out</th>
                  <th className="py-2.5 px-4">Hours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {myAttendance.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-6 text-center text-[#858585]">
                      No attendance logs yet. Click Clock In above to start your shift.
                    </td>
                  </tr>
                ) : (
                  myAttendance.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 px-4 font-mono">{a.work_date}</td>
                      <td className="py-2.5 px-4">
                        {new Date(a.clock_in).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="py-2.5 px-4">
                        {a.clock_out
                          ? new Date(a.clock_out).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "Active"}
                      </td>
                      <td className="py-2.5 px-4 font-bold">
                        {a.total_hours ? `${a.total_hours} hrs` : "—"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-black/10 overflow-x-auto">
            <div className="px-4 py-3 bg-[#F2F2F2] border-b border-black/10 text-xs font-black uppercase">
              My Leave Requests ({myLeaves.length})
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-black/10 text-[11px] uppercase text-[#858585]">
                  <th className="py-2.5 px-4">Ref / Type</th>
                  <th className="py-2.5 px-4">Dates</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10">
                {myLeaves.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-6 text-center text-[#858585]">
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
                            onClick={() => handleCancelLeave(l.id)}
                            className="px-2 py-1 border border-black/20 text-[10px] uppercase cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: HR Leave Approvals */}
      {isHRAdmin && tab === "hr_leaves" && (
        <div className="bg-white border border-black/10 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-black/10 text-[11px] uppercase text-[#858585]">
                <th className="py-3 px-4">Ref #</th>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Type / Dates</th>
                <th className="py-3 px-4">Reason</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10">
              {allLeaves.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 px-4 font-mono font-bold text-[#D71920]">{l.reference_code}</td>
                  <td className="py-3 px-4">
                    <div className="font-bold">{l.employee_name}</div>
                    <div className="text-[11px] text-[#858585]">
                      {l.employee_code} · {l.department}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="uppercase font-bold">
                      {l.leave_type} ({l.days_count} days)
                    </div>
                    <div className="text-[11px] text-[#858585]">
                      {l.start_date} to {l.end_date}
                    </div>
                  </td>
                  <td className="py-3 px-4 max-w-xs">{l.reason}</td>
                  <td className="py-3 px-4 uppercase font-bold text-[11px]">{l.status}</td>
                  <td className="py-3 px-4 text-right">
                    {l.status === "pending" ? (
                      <div className="inline-flex gap-1.5">
                        <button
                          onClick={() => handleReviewLeave(l.id, "approved")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-700 text-white text-[11px] font-bold uppercase cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => handleReviewLeave(l.id, "rejected")}
                          className="px-2.5 py-1 bg-[#D71920] text-white text-[11px] font-bold uppercase cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-[#858585]">
                        {l.reviewer_name ? `By ${l.reviewer_name}` : "—"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: Company Attendance */}
      {isHRAdmin && tab === "hr_attendance" && (
        <div className="bg-white border border-black/10 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-black/10 text-[11px] uppercase text-[#858585]">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Employee</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Clock In</th>
                <th className="py-3 px-4">Clock Out</th>
                <th className="py-3 px-4">Total Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10">
              {allAttendance.map((a) => (
                <tr key={a.id}>
                  <td className="py-3 px-4 font-mono">{a.work_date}</td>
                  <td className="py-3 px-4 font-bold">{a.employee_name}</td>
                  <td className="py-3 px-4">{a.department}</td>
                  <td className="py-3 px-4">{new Date(a.clock_in).toLocaleTimeString()}</td>
                  <td className="py-3 px-4">
                    {a.clock_out ? new Date(a.clock_out).toLocaleTimeString() : "On Shift"}
                  </td>
                  <td className="py-3 px-4 font-bold">
                    {a.total_hours ? `${a.total_hours} hrs` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: Employee Directory */}
      {isHRAdmin && tab === "hr_directory" && (
        <div className="bg-white border border-black/10 overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#F2F2F2] border-b border-black/10 text-[11px] uppercase text-[#858585]">
                <th className="py-3 px-4">Emp Code</th>
                <th className="py-3 px-4">Name & Roles</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">Job Title</th>
                <th className="py-3 px-4">Leave Balance</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/10">
              {allEmployees.map((emp) => (
                <tr key={emp.id}>
                  <td className="py-3 px-4 font-mono font-bold text-[#D71920]">{emp.employee_code}</td>
                  <td className="py-3 px-4">
                    <div className="font-bold">{emp.full_name}</div>
                    <div className="text-[11px] text-[#858585]">{emp.roles.join(", ")}</div>
                  </td>
                  <td className="py-3 px-4">{emp.department}</td>
                  <td className="py-3 px-4">{emp.job_title}</td>
                  <td className="py-3 px-4 font-bold">{emp.leave_balance_days} days</td>
                  <td className="py-3 px-4 uppercase font-bold text-[11px]">
                    {emp.employment_status}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => openEditEmployee(emp)}
                      className="px-2.5 py-1 border border-black/20 hover:border-[#D71920] text-[11px] font-bold uppercase cursor-pointer"
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* File Leave Modal */}
      {showLeaveModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md border border-black/15 p-6 text-xs">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-black/10">
              <h3 className="text-sm font-black uppercase">File Leave Request</h3>
              <button onClick={() => setShowLeaveModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitLeave} className="space-y-3">
              <div>
                <label className="block font-bold uppercase mb-1">Leave Type</label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2 bg-white"
                >
                  <option value="vacation">Vacation Leave (Paid)</option>
                  <option value="sick">Sick Leave (Paid)</option>
                  <option value="emergency">Emergency Leave (Paid)</option>
                  <option value="unpaid">Unpaid Leave</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase mb-1">Start Date *</label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full border border-black/20 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold uppercase mb-1">End Date *</label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full border border-black/20 px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold uppercase mb-1">Reason *</label>
                <textarea
                  rows={3}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#D71920] text-white font-bold uppercase tracking-wider cursor-pointer"
              >
                Submit Leave Request
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Employee Modal */}
      {editEmp && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md border border-black/15 p-6 text-xs">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-black/10">
              <h3 className="text-sm font-black uppercase">
                Edit Employee — {editEmp.employee_code}
              </h3>
              <button onClick={() => setEditEmp(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEmployee} className="space-y-3">
              <div>
                <label className="block font-bold uppercase mb-1">Department</label>
                <input
                  required
                  value={empDept}
                  onChange={(e) => setEmpDept(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-bold uppercase mb-1">Job Title</label>
                <input
                  required
                  value={empTitle}
                  onChange={(e) => setEmpTitle(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold uppercase mb-1">Status</label>
                  <select
                    value={empStatus}
                    onChange={(e) => setEmpStatus(e.target.value)}
                    className="w-full border border-black/20 px-3 py-2 bg-white"
                  >
                    <option value="active">Active</option>
                    <option value="on_leave">On Leave</option>
                    <option value="terminated">Terminated</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold uppercase mb-1">Leave Balance (Days)</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={empBalance}
                    onChange={(e) => setEmpBalance(e.target.value)}
                    className="w-full border border-black/20 px-3 py-2"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#111111] text-white font-bold uppercase tracking-wider cursor-pointer"
              >
                Save Employee Record
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
