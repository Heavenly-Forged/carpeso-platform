import { useAuth } from "../context/AuthContext";

export function ManagementDashboardPlaceholder() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <div className="bg-white border border-black/10 p-6">
        <div className="text-xs uppercase tracking-widest text-[#D71920] font-bold mb-1">
          Phase 1 Foundation Complete
        </div>
        <h2 className="text-2xl font-black tracking-tight">
          Welcome, {user?.full_name}
        </h2>
        <p className="text-sm text-[#858585] mt-1">
          RBAC session verified. Your active roles and backend-enforced permissions are loaded below.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white border border-black/10 p-6">
          <h3 className="text-xs font-bold uppercase tracking-widest text-[#858585] mb-3">
            Assigned Roles
          </h3>
          <div className="flex flex-wrap gap-2">
            {user?.roles.map((role) => (
              <span
                key={role}
                className="px-3 py-1 bg-[#111111] text-white text-xs font-semibold uppercase tracking-wider"
              >
                {role}
              </span>
            ))}
          </div>
        </div>

        <div className="bg-white border border-black/10 p-6">
          <h3 className="text-xs font-bold uppercase tracking-widest text-[#858585] mb-3">
            Active Permissions ({user?.permissions.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {user?.permissions.map((perm) => (
              <span
                key={perm}
                className="px-2 py-0.5 bg-[#F2F2F2] border border-black/10 text-[11px] font-mono text-[#111111]"
              >
                {perm}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
