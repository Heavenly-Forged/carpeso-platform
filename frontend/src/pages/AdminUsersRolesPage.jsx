import { useEffect, useState } from "react";
import { KeyRound, Plus, Search, ShieldCheck, UserCheck, UserX, X } from "lucide-react";
import { apiRequest } from "../services/api";
import { ResponsiveTable } from "../components/ResponsiveTable";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { useAuth } from "../context/AuthContext";

export function AdminUsersRolesPage() {
  const { user: currentUser, hasPermission } = useAuth();
  const [activeTab, setActiveTab] = useState("users");

  // Users & Departments state
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState({ type: "", text: "" });

  const [statusTarget, setStatusTarget] = useState(null);

  // Create Employee Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [empForm, setEmpForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: "",
    employee_code: "",
    department_id: "",
    position: "",
    hire_date: "",
    role_names: ["Sales Employee"],
  });

  // Edit Roles Modal state
  const [editingRolesUser, setEditingRolesUser] = useState(null);
  const [selectedRoles, setSelectedRoles] = useState([]);

  // Reset Password Modal state
  const [resetUser, setResetUser] = useState(null);
  const [newPassword, setNewPassword] = useState("");

  // Role Matrix editing state
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [draftRolePerms, setDraftRolePerms] = useState([]);
  const [savingMatrix, setSavingMatrix] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (typeFilter !== "all") params.set("user_type", typeFilter);

      const [usersData, deptsData, rolesData, permsData] = await Promise.all([
        hasPermission("users:manage") ? apiRequest(`/admin/users?${params.toString()}`) : Promise.resolve([]),
        hasPermission("users:manage") ? apiRequest("/admin/departments") : Promise.resolve([]),
        hasPermission("roles:manage") ? apiRequest("/admin/roles") : Promise.resolve([]),
        hasPermission("roles:manage") ? apiRequest("/admin/permissions") : Promise.resolve([]),
      ]);

      setUsers(usersData);
      setDepartments(deptsData);
      setRoles(rolesData);
      setPermissions(permsData);

      const editableRoles = rolesData.filter((r) => r.name !== "Customer");
      if (editableRoles.length > 0 && !selectedRoleId) {
        setSelectedRoleId(editableRoles[0].id);
        setDraftRolePerms(editableRoles[0].permissions);
      }
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [typeFilter]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    loadAll();
  }

  function toggleEmpFormRole(roleName) {
    setEmpForm((prev) => {
      const exists = prev.role_names.includes(roleName);
      const next = exists
        ? prev.role_names.filter((r) => r !== roleName)
        : [...prev.role_names, roleName];
      return { ...prev, role_names: next };
    });
  }

  async function handleCreateEmployee(e) {
    e.preventDefault();
    setBanner({ type: "", text: "" });
    try {
      const payload = {
        ...empForm,
        department_id: empForm.department_id || null,
        hire_date: empForm.hire_date || null,
      };
      await apiRequest("/admin/employees", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setShowCreateModal(false);
      setEmpForm({
        full_name: "",
        email: "",
        phone: "",
        password: "",
        employee_code: "",
        department_id: "",
        position: "",
        hire_date: "",
        role_names: ["Sales Employee"],
      });
      setBanner({ type: "success", text: "Employee account created and logged." });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function handleToggleStatus(targetUser) {
    setBanner({ type: "", text: "" });
    try {
      await apiRequest(`/admin/users/${targetUser.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !targetUser.is_active }),
      });
      setBanner({
        type: "success",
        text: `${targetUser.full_name} is now ${!targetUser.is_active ? "active" : "deactivated"}.`,
      });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  function openRolesEditor(targetUser) {
    setEditingRolesUser(targetUser);
    setSelectedRoles(targetUser.roles);
  }

  async function handleSaveUserRoles(e) {
    e.preventDefault();
    try {
      await apiRequest(`/admin/users/${editingRolesUser.id}/roles`, {
        method: "PATCH",
        body: JSON.stringify({ role_names: selectedRoles }),
      });
      setEditingRolesUser(null);
      setBanner({ type: "success", text: "Employee roles updated." });
      loadAll();
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    try {
      const res = await apiRequest(`/admin/users/${resetUser.id}/reset-password`, {
        method: "POST",
        body: JSON.stringify({ new_password: newPassword }),
      });
      setResetUser(null);
      setNewPassword("");
      setBanner({ type: "success", text: res.message });
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    }
  }

  function selectMatrixRole(roleId) {
    setSelectedRoleId(roleId);
    const found = roles.find((r) => r.id === roleId);
    setDraftRolePerms(found ? found.permissions : []);
  }

  function toggleMatrixPerm(code) {
    setDraftRolePerms((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  async function handleSaveRolePermissions() {
    if (!selectedRoleId) return;
    setSavingMatrix(true);
    setBanner({ type: "", text: "" });
    try {
      const updated = await apiRequest(`/admin/roles/${selectedRoleId}/permissions`, {
        method: "PUT",
        body: JSON.stringify({ permission_codes: draftRolePerms }),
      });
      setRoles((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setBanner({ type: "success", text: `Permissions updated for role "${updated.name}".` });
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    } finally {
      setSavingMatrix(false);
    }
  }

  const employeeRoles = roles.filter((r) => r.name !== "Customer");
  const groupedPermissions = permissions.reduce((acc, p) => {
    acc[p.module] = acc[p.module] || [];
    acc[p.module].push(p);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black uppercase tracking-tight">Users, Employees & RBAC</h2>
          <p className="text-xs text-[#858585]">
            Provision staff accounts, manage account access, and configure role permissions.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab("users")}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer border ${
              activeTab === "users"
                ? "bg-[#111111] text-white border-[#111111]"
                : "bg-white text-[#111111] border-black/15"
            }`}
          >
            Accounts ({users.length})
          </button>
          <button
            onClick={() => setActiveTab("roles")}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer border ${
              activeTab === "roles"
                ? "bg-[#111111] text-white border-[#111111]"
                : "bg-white text-[#111111] border-black/15"
            }`}
          >
            Roles & Permissions
          </button>
        </div>
      </div>

      {banner.text && (
        <div
          className={`p-3.5 text-xs border flex items-center justify-between ${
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

      {activeTab === "users" && (
        <div className="bg-white border border-black/10">
          <div className="p-4 border-b border-black/10 flex flex-col md:flex-row gap-3 justify-between">
            <form onSubmit={handleSearchSubmit} className="flex gap-2 flex-1 max-w-md">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#858585] absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name or email..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-black/15 focus:outline-none focus:border-[#D71920]"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-[#111111] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Search
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              {["all", "employee", "customer"].map((t) => (
                <button
                  key={t}
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-2 text-xs uppercase tracking-wider cursor-pointer border ${
                    typeFilter === t
                      ? "bg-[#D71920] text-white border-[#D71920] font-bold"
                      : "bg-[#F2F2F2] text-[#111111] border-black/10"
                  }`}
                >
                  {t}
                </button>
              ))}

              <button
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D71920] hover:bg-[#b5141a] text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                New Employee
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <ResponsiveTable>
              <thead>
                <tr className="bg-[#F2F2F2] border-b border-black/10 text-[11px] uppercase tracking-wider text-[#858585]">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Type / Dept</th>
                  <th className="py-3 px-4">Roles</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/10 text-xs">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-[#858585]">
                      Loading accounts...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-[#858585]">
                      No accounts match your filter.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#F2F2F2]/50">
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-[#111111]">{u.full_name}</div>
                        <div className="text-[#858585] font-mono text-[11px]">{u.email}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="uppercase font-semibold text-[11px]">{u.user_type}</span>
                        {u.employee_profile && (
                          <div className="text-[11px] text-[#858585]">
                            {u.employee_profile.employee_code} ·{" "}
                            {u.employee_profile.department_name || "Unassigned"} ·{" "}
                            {u.employee_profile.position}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1">
                          {u.roles.map((r) => (
                            <span
                              key={r}
                              className="px-2 py-0.5 bg-[#111111] text-white text-[10px] uppercase tracking-wider"
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            u.is_active
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-[#D71920]"
                          }`}
                        >
                          {u.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                        {u.user_type === "employee" && (
                          <button
                            onClick={() => openRolesEditor(u)}
                            title="Edit Roles"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F2F2F2] hover:bg-black hover:text-white border border-black/15 text-[11px] uppercase cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Roles
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setResetUser(u);
                            setNewPassword("");
                          }}
                          title="Reset Password"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#F2F2F2] hover:bg-black hover:text-white border border-black/15 text-[11px] uppercase cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          Reset
                        </button>
                        {u.id !== currentUser?.id && (
                          <button
                            onClick={() => (u.is_active ? setStatusTarget(u) : handleToggleStatus(u))}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] uppercase cursor-pointer border ${
                              u.is_active
                                ? "bg-white hover:bg-[#D71920] hover:text-white border-black/15 text-[#D71920]"
                                : "bg-emerald-600 text-white border-emerald-600"
                            }`}
                          >
                            {u.is_active ? (
                              <>
                                <UserX className="w-3.5 h-3.5" />
                                Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                Activate
                              </>
                            )}
                          </button>
                        )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </ResponsiveTable>
          </div>
        </div>
      )}

      {activeTab === "roles" && (
        <div className="bg-white border border-black/10 p-4 sm:p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-black/10">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
              <label className="text-xs font-bold uppercase tracking-wider text-[#858585]">
                Configure Role:
              </label>
              <select
                value={selectedRoleId}
                onChange={(e) => selectMatrixRole(e.target.value)}
                className="px-3 py-2 text-xs font-bold bg-[#F2F2F2] border border-black/15 focus:outline-none focus:border-[#D71920]"
              >
                {employeeRoles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.permissions.length} permissions)
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleSaveRolePermissions}
              disabled={savingMatrix}
              className="px-5 py-2.5 bg-[#D71920] hover:bg-[#b5141a] text-white text-xs font-bold uppercase tracking-widest cursor-pointer disabled:opacity-50"
            >
              {savingMatrix ? "Saving..." : "Save Role Permissions"}
            </button>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {Object.entries(groupedPermissions).map(([moduleName, perms]) => (
              <div key={moduleName} className="border border-black/10 p-4 bg-[#F2F2F2]/40">
                <h4 className="text-xs font-black uppercase tracking-widest text-[#D71920] mb-3">
                  {moduleName}
                </h4>
                <div className="space-y-2.5">
                  {perms.map((p) => {
                    const checked = draftRolePerms.includes(p.code);
                    return (
                      <label
                        key={p.id}
                        className="flex items-start gap-2.5 text-xs cursor-pointer select-none"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMatrixPerm(p.code)}
                          className="mt-0.5 accent-[#D71920]"
                        />
                        <div>
                          <div className="font-mono font-semibold text-[#111111]">{p.code}</div>
                          <div className="text-[11px] text-[#858585]">{p.description}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(statusTarget)}
        variant="light"
        title="Deactivate this account?"
        message={`${statusTarget?.full_name} (${statusTarget?.email}) will be signed out and unable to sign in until reactivated.`}
        confirmLabel="Deactivate"
        onConfirm={() => {
          handleToggleStatus(statusTarget);
          setStatusTarget(null);
        }}
        onCancel={() => setStatusTarget(null)}
      />

      {/* Create Employee Modal */}
      {showCreateModal && (
        <div className="modal-backdrop fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="modal-panel bg-white text-[#111111] w-full max-w-lg border border-black/20 p-6">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-black/10">
              <h3 className="text-sm font-black uppercase tracking-wider">Create Employee Account</h3>
              <button onClick={() => setShowCreateModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateEmployee} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block uppercase tracking-wider text-[#858585] mb-1">Full Name *</label>
                  <input
                    required
                    value={empForm.full_name}
                    onChange={(e) => setEmpForm({ ...empForm, full_name: e.target.value })}
                    className="w-full border border-black/20 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block uppercase tracking-wider text-[#858585] mb-1">Employee Code *</label>
                  <input
                    required
                    placeholder="EMP-0002"
                    value={empForm.employee_code}
                    onChange={(e) => setEmpForm({ ...empForm, employee_code: e.target.value })}
                    className="w-full border border-black/20 px-3 py-2 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block uppercase tracking-wider text-[#858585] mb-1">Work Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="staff@carpeso.com"
                    value={empForm.email}
                    onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                    className="w-full border border-black/20 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block uppercase tracking-wider text-[#858585] mb-1">Temporary Password *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={empForm.password}
                    onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })}
                    className="w-full border border-black/20 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block uppercase tracking-wider text-[#858585] mb-1">Department</label>
                  <select
                    value={empForm.department_id}
                    onChange={(e) => setEmpForm({ ...empForm, department_id: e.target.value })}
                    className="w-full border border-black/20 px-3 py-2 bg-white"
                  >
                    <option value="">-- Select Department --</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block uppercase tracking-wider text-[#858585] mb-1">Position / Title *</label>
                  <input
                    required
                    placeholder="Sales Executive"
                    value={empForm.position}
                    onChange={(e) => setEmpForm({ ...empForm, position: e.target.value })}
                    className="w-full border border-black/20 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block uppercase tracking-wider text-[#858585] mb-1.5">Assign Roles *</label>
                <div className="grid grid-cols-2 gap-2 p-3 bg-[#F2F2F2] border border-black/10">
                  {employeeRoles.map((r) => (
                    <label key={r.id} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={empForm.role_names.includes(r.name)}
                        onChange={() => toggleEmpFormRole(r.name)}
                        className="accent-[#D71920]"
                      />
                      <span>{r.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-black/20 uppercase tracking-wider cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#D71920] text-white font-bold uppercase tracking-wider cursor-pointer"
                >
                  Create Employee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Roles Modal */}
      {editingRolesUser && (
        <div className="modal-backdrop fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="modal-panel bg-white text-[#111111] w-full max-w-md border border-black/20 p-6">
            <h3 className="text-sm font-black uppercase tracking-wider mb-1">
              Assign Roles — {editingRolesUser.full_name}
            </h3>
            <p className="text-xs text-[#858585] mb-4">{editingRolesUser.email}</p>

            <form onSubmit={handleSaveUserRoles} className="space-y-4 text-xs">
              <div className="space-y-2 p-3 bg-[#F2F2F2] border border-black/10">
                {employeeRoles.map((r) => (
                  <label key={r.id} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedRoles.includes(r.name)}
                      onChange={() =>
                        setSelectedRoles((prev) =>
                          prev.includes(r.name) ? prev.filter((x) => x !== r.name) : [...prev, r.name]
                        )
                      }
                      className="accent-[#D71920]"
                    />
                    <span className="font-semibold">{r.name}</span>
                  </label>
                ))}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingRolesUser(null)}
                  className="px-4 py-2 border border-black/20 uppercase cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#111111] text-white font-bold uppercase cursor-pointer"
                >
                  Save Roles
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetUser && (
        <div className="modal-backdrop fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="modal-panel bg-white text-[#111111] w-full max-w-md border border-black/20 p-6">
            <h3 className="text-sm font-black uppercase tracking-wider mb-1">
              Reset Password — {resetUser.full_name}
            </h3>
            <p className="text-xs text-[#858585] mb-4">{resetUser.email}</p>

            <form onSubmit={handleResetPassword} className="space-y-4 text-xs">
              <div>
                <label className="block uppercase tracking-wider text-[#858585] mb-1">
                  New Password (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full border border-black/20 px-3 py-2"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetUser(null)}
                  className="px-4 py-2 border border-black/20 uppercase cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#D71920] text-white font-bold uppercase cursor-pointer"
                >
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
