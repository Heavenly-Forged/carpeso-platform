import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  CalendarCheck,
  Car,
  ClipboardList,
  FileText,
  Gauge,
  LayoutGrid,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  User,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { CartDrawer } from "../components/CartDrawer";
import { BrandLogo } from "../components/BrandLogo";
import { ConfirmDialog } from "../components/ConfirmDialog";

export function CustomerLayout() {
  const { user, logout } = useAuth();
  const { totalCount, setDrawerOpen } = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [sessionEndedBanner, setSessionEndedBanner] = useState(false);
  if (user && sessionEndedBanner) setSessionEndedBanner(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Close mobile drawer automatically on route or hash change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname, location.hash]);

  // Prevent background scroll while mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  async function handleConfirmLogout() {
    setConfirmLogoutOpen(false);
    setMobileMenuOpen(false);
    await logout();
    navigate("/", { replace: true });
  }

  const navClass = ({ isActive }) =>
    isActive
      ? "text-white font-semibold"
      : "text-zinc-400 hover:text-white transition";

  const mobileLinkClass =
    "flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/10 active:bg-white/15 transition";

  return (
    <div className="min-h-screen flex flex-col bg-[#0D0D0F] text-[#F4F4F5]">
      <header className="sticky top-0 z-40 bg-[#0D0D0F]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          {/* Left: Mobile Hamburger + Brand Logo */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="md:hidden p-2 -ml-1 rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link to="/" className="flex items-center shrink-0">
              <BrandLogo variant="dark" size="md" />
            </Link>
          </div>

          {/* Center: Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-8 text-xs font-medium tracking-wide">
            <NavLink to="/" end className={navClass}>Showroom</NavLink>
            <NavLink to="/vehicles" className={navClass}>Vehicles</NavLink>
            <NavLink to="/parts" className={navClass}>Parts & Gear</NavLink>
            {user?.user_type === "customer" && (
              <NavLink to="/my-bookings" className={navClass}>My Garage & Orders</NavLink>
            )}
          </nav>

          {/* Right: Cart & Account Actions */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open parts cart"
              className="relative flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#16161A] hover:border-white/25 border border-white/10 transition cursor-pointer"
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
                    className="hidden sm:inline-flex md:hidden items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#16161A] border border-white/10"
                  >
                    Garage
                  </Link>
                )}
                {user.user_type === "employee" && (
                  <Link
                    to="/manage"
                    className="hidden sm:inline-block px-3 py-1.5 rounded-lg text-[11px] font-semibold bg-[#D71920] hover:bg-[#b8141a] text-white transition"
                  >
                    Operations
                  </Link>
                )}
                <div className="hidden md:flex items-center gap-2 text-xs text-zinc-400 bg-[#16161A] px-3 py-1.5 rounded-lg border border-white/10">
                  <User className="w-3.5 h-3.5 text-[#D71920]" />
                  <span className="text-zinc-200 font-medium">{user.full_name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmLogoutOpen(true)}
                  aria-label="Log out"
                  className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#16161A] hover:bg-[#D71920] border border-white/10 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Log out</span>
                </button>
              </>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#D71920] hover:bg-[#b8141a] text-white transition"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-black/80 backdrop-blur-xs flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div className="w-[84vw] max-w-xs bg-[#121216] border-r border-white/10 h-full flex flex-col justify-between overflow-y-auto">
            <div>
              {/* Drawer Header */}
              <div className="h-16 px-4 border-b border-white/10 flex items-center justify-between">
                <BrandLogo variant="dark" size="sm" />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* User Profile Card */}
              {user && (
                <div className="p-4 border-b border-white/10 bg-[#17171D]">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#D71920]/20 border border-[#D71920]/40 flex items-center justify-center text-[#D71920] font-display font-bold text-sm shrink-0">
                      {user.full_name?.charAt(0)?.toUpperCase() || "U"}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{user.full_name}</div>
                      <div className="text-[11px] text-zinc-400 truncate">{user.email}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Showroom Navigation */}
              <div className="p-3.5 space-y-1">
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                  Showroom & Store
                </div>
                <Link to="/" onClick={() => setMobileMenuOpen(false)} className={mobileLinkClass}>
                  <LayoutGrid className="w-4 h-4 text-[#D71920]" />
                  Showroom Home
                </Link>
                <Link to="/vehicles" onClick={() => setMobileMenuOpen(false)} className={mobileLinkClass}>
                  <Car className="w-4 h-4 text-[#D71920]" />
                  Vehicles Catalog
                </Link>
                <Link to="/parts" onClick={() => setMobileMenuOpen(false)} className={mobileLinkClass}>
                  <Wrench className="w-4 h-4 text-[#D71920]" />
                  Parts & Riding Gear
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setDrawerOpen(true);
                  }}
                  className={`${mobileLinkClass} w-full text-left cursor-pointer`}
                >
                  <ShoppingBag className="w-4 h-4 text-[#D71920]" />
                  <span>Parts Cart</span>
                  {totalCount > 0 && (
                    <span className="ml-auto px-2 py-0.5 rounded-full bg-[#D71920] text-white text-[10px] font-mono font-bold">
                      {totalCount}
                    </span>
                  )}
                </button>
              </div>

              {/* Customer Account Sections */}
              {user?.user_type === "customer" && (
                <div className="p-3.5 pt-2 border-t border-white/10 space-y-1">
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                    My Customer Account
                  </div>
                  <Link
                    to="/my-bookings"
                    onClick={() => setMobileMenuOpen(false)}
                    className={mobileLinkClass}
                  >
                    <Gauge className="w-4 h-4 text-[#D71920]" />
                    Account & Garage Overview
                  </Link>
                  <Link
                    to="/my-bookings#profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className={mobileLinkClass}
                  >
                    <User className="w-4 h-4 text-[#D71920]" />
                    Profile & Account Details
                  </Link>
                  <Link
                    to="/my-bookings#reservations"
                    onClick={() => setMobileMenuOpen(false)}
                    className={mobileLinkClass}
                  >
                    <Car className="w-4 h-4 text-[#D71920]" />
                    Vehicle Reservations & Tracking
                  </Link>
                  <Link
                    to="/my-bookings#orders"
                    onClick={() => setMobileMenuOpen(false)}
                    className={mobileLinkClass}
                  >
                    <Package className="w-4 h-4 text-[#D71920]" />
                    Parts & Gear Orders
                  </Link>
                  <Link
                    to="/my-bookings#appointments"
                    onClick={() => setMobileMenuOpen(false)}
                    className={mobileLinkClass}
                  >
                    <CalendarCheck className="w-4 h-4 text-[#D71920]" />
                    Showroom Appointments
                  </Link>
                  <Link
                    to="/my-bookings#invoices"
                    onClick={() => setMobileMenuOpen(false)}
                    className={mobileLinkClass}
                  >
                    <FileText className="w-4 h-4 text-[#D71920]" />
                    Invoices & Payment Proofs
                  </Link>
                </div>
              )}

              {user?.user_type === "employee" && (
                <div className="p-3.5 pt-2 border-t border-white/10 space-y-1">
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-widest text-zinc-500">
                    Staff Workspace
                  </div>
                  <Link
                    to="/manage"
                    onClick={() => setMobileMenuOpen(false)}
                    className={mobileLinkClass}
                  >
                    <ClipboardList className="w-4 h-4 text-[#D71920]" />
                    Operations Portal
                  </Link>
                </div>
              )}
            </div>

            {/* Bottom Auth Action */}
            <div className="p-4 border-t border-white/10">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setConfirmLogoutOpen(true);
                  }}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#1C1C22] hover:bg-[#D71920] text-xs font-semibold text-white transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Log out
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 rounded-lg border border-white/15 text-center text-xs font-semibold text-white"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2.5 rounded-lg bg-[#D71920] text-center text-xs font-semibold text-white"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Backdrop click to close */}
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 h-full cursor-pointer"
          />
        </div>
      )}

            {loggingOut && (
        <div className="fixed inset-0 z-[100] bg-[#0B0B0D]/95 backdrop-blur-md text-white flex flex-col items-center justify-center gap-3 animate-fade-in">
          <div className="w-9 h-9 rounded-full border-2 border-[#D71920] border-t-transparent animate-spin" />
          <div className="font-display text-base font-bold tracking-wide">Signing Out</div>
          <p className="text-xs text-zinc-400">Your session has ended. Returning to public showroom...</p>
        </div>
      )}
      {sessionEndedBanner && !user && (
        <div className="bg-zinc-900 border-b border-white/10 text-zinc-200 text-xs px-4 py-2.5 flex items-center justify-between gap-3 animate-fade-in">
          <span>Your session has ended. You are now viewing the public CARPESO showroom.</span>
          <button
            type="button"
            onClick={() => setSessionEndedBanner(false)}
            className="text-zinc-400 hover:text-white underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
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
        <div key={location.pathname} className="animate-page-enter">
          <Outlet />
        </div>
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
