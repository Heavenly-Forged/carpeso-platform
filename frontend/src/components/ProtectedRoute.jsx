import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function ProtectedRoute({ children, allowedUserType }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#111111] text-white flex items-center justify-center">
        <div className="text-sm uppercase tracking-widest text-[#858585]">Initializing CARPESO...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedUserType && user.user_type !== allowedUserType) {
    return <Navigate to={user.user_type === "employee" ? "/manage" : "/"} replace />;
  }

  return children;
}
