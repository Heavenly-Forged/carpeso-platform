import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { LogOut, ShoppingBag, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { CartDrawer } from "../components/CartDrawer";
import { BrandLogo } from "../components/BrandLogo";
import { ConfirmDialog } from "../components/ConfirmDialog";

export function CustomerLayout() {
  const { user, logout } = useAuth();
  const { totalCount, setDrawerOpen } = useCart();
  const navigate = useNavigate();
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);

  async function handleConfirmLogout() {
    setConfirmLogoutOpen(false);
    await logout();
    navigate("/", { replace: true });
  }

  const navClass = ({ isActive }) =>
    isActive
      ? "text-white font-semibold"
      : "text-zinc-400 hover:text-white transition";

  return (
    <div className="min-h-screen flex flex-col bg-[#0D0D0F] text-[#F4F4F5]">
      <header className="sticky top-0 z-40 bg-[#0D0D0F]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center">
            <BrandLogo variant="dark" size="md" />
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-xs font-medium tracking-wide">
            <NavLink to="/" end className={navClass}>Showroom</NavLink>
            <NavLink to="/vehicles" className={navClass}>Vehicles</NavLink>
            <NavLink to="/parts" className={navClass}>Parts & Gear</NavLink>
            {user?.user_type === "customer" && (
              <NavLink to="/my-bookings" className={navClass}>My Garage & Orders</NavLink>
            )}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open parts cart"
              className="relative flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium bg-[#16161A] hover:border-white/25 border border-white/10 transition cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#D71920]" />
              <span className="hidden sm:inline">Cart</span>
              {totalCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#D71920] text-white text-[10px] font-mono font-bold flex items-center justify-center">
                  {totalCount}
                </span>
              )}
            </button>

            {user ? (
              <>
                {user.user_type === "customer" && (
                  <Link
                    to="/my-bookings"
                    className="md:hidden px-2.5 py-1.5 rounded-md text-[11px] font-medium bg-[#16161A] border border-white/10"
                  >
                    Garage
                  </Link>
                )}
                {user.user_type === "employee" && (
                  <Link
                    to="/manage"
                    className="hidden sm:inline-block px-3 py-1.5 rounded-md text-[11px] font-semibold bg-[#D71920] hover:bg-[#b8141a] text-white transition"
                  >
                    Operations
                  </Link>
                )}
                <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-400 bg-[#16161A] px-3 py-1.5 rounded-md border border-white/10">
                  <User className="w-3.5 h-3.5 text-[#D71920]" />
                  <span className="text-zinc-200 font-medium">{user.full_name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmLogoutOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#16161A] hover:bg-[#D71920] border border-white/10 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Log out</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-1.5 rounded-md text-xs font-semibold bg-[#D71920] hover:bg-[#b8141a] text-white transition"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <CartDrawer />

      <ConfirmDialog
        open={confirmLogoutOpen}
        variant="dark"
        title="Log out of CARPESO?"
        message="You will be signed out of your current session and returned to the public showroom."
        confirmLabel="Log out"
        cancelLabel="Cancel"
        onConfirm={handleConfirmLogout}
        onCancel={() => setConfirmLogoutOpen(false)}
      />

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-[#09090B] border-t border-white/10 py-10 px-4 text-xs text-zinc-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
          <BrandLogo variant="dark" size="sm" />
          <p>Company-Exclusive Performance Showroom, Parts & Service Operations</p>
        </div>
      </footer>
    </div>
  );
}
