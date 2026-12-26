import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function ProtectedRoute({ children, allowedUserType }) {
  const { user, loading, connectionFailed, restoreSession, signOutPhase } = useAuth();
  const location = useLocation();

  // The sign-out overlay is on screen and will move to the showroom itself
  if (!user && signOutPhase) return null;

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0D0D0F] text-white flex flex-col items-center justify-center gap-4">
        <div className="w-9 h-9 rounded-full border-2 border-[#D71920] border-t-transparent animate-spin" />
        <div className="text-xs text-zinc-400">Restoring your session...</div>
      </div>
    );
  }

  if (!user && connectionFailed) {
    return (
      <div className="min-h-screen bg-[#0D0D0F] text-white flex flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="font-display text-lg font-bold">We can't reach the server</div>
        <p className="text-xs text-zinc-400 max-w-xs">
          You are still signed in on this device. Check your connection, then try again.
        </p>
        <button
          type="button"
          onClick={restoreSession}
          className="px-5 py-2.5 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-xs font-semibold transition cursor-pointer"
        >
          Try again
        </button>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  if (allowedUserType && user.user_type !== allowedUserType) {
    return <Navigate to={user.user_type === "employee" ? "/manage" : "/"} replace />;
  }

  return children;
}
