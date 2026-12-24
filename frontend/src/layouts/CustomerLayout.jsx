import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { Car, LogOut, ShoppingBag, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { CartDrawer } from "../components/CartDrawer";

export function CustomerLayout() {
  const { user, logout } = useAuth();
  const { totalCount, setDrawerOpen } = useCart();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate("/login");
  }

  const navClass = ({ isActive }) =>
    isActive ? "text-white font-bold" : "hover:text-[#D71920] transition";

  return (
    <div className="min-h-screen flex flex-col bg-[#111111] text-white">
      <header className="sticky top-0 z-40 bg-[#111111]/95 backdrop-blur border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="w-8 h-8 bg-[#D71920] flex items-center justify-center font-black tracking-tighter text-white">
              C
            </span>
            <span className="font-extrabold tracking-[0.2em] text-lg">
              CAR<span className="text-[#D71920]">PESO</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-xs uppercase tracking-widest text-[#858585]">
            <NavLink to="/" end className={navClass}>Showroom</NavLink>
            <NavLink to="/vehicles" className={navClass}>Vehicles</NavLink>
            <NavLink to="/parts" className={navClass}>Parts & Gear</NavLink>
            {user?.user_type === "customer" && (
              <NavLink to="/my-bookings" className={navClass}>My Garage & Orders</NavLink>
            )}
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setDrawerOpen(true)}
              className="relative flex items-center gap-1.5 px-3 py-1.5 text-xs uppercase tracking-wider bg-[#1C1C1C] hover:border-[#D71920] border border-white/15 transition cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#D71920]" />
              <span className="hidden sm:inline">Cart</span>
              {totalCount > 0 && (
                <span className="px-1.5 py-0.2 bg-[#D71920] text-white text-[10px] font-bold">
                  {totalCount}
                </span>
              )}
            </button>

            {user ? (
              <>
                {user.user_type === "customer" && (
                  <Link
                    to="/my-bookings"
                    className="md:hidden px-2.5 py-1.5 text-[11px] uppercase tracking-wider bg-[#1C1C1C] border border-white/15"
                  >
                    Garage
                  </Link>
                )}
                {user.user_type === "employee" && (
                  <Link
                    to="/manage"
                    className="hidden sm:inline-block px-3 py-1.5 text-[11px] uppercase tracking-wider bg-[#D71920] text-white font-bold"
                  >
                    Manage Portal
                  </Link>
                )}
                <div className="hidden sm:flex items-center gap-2 text-xs text-[#858585] bg-[#1C1C1C] px-3 py-1.5 border border-white/10">
                  <User className="w-3.5 h-3.5 text-[#D71920]" />
                  <span className="text-white font-medium">{user.full_name}</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs uppercase tracking-wider bg-[#1C1C1C] hover:bg-[#D71920] border border-white/10 transition cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 text-xs uppercase tracking-widest text-white hover:text-[#D71920] transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-xs uppercase tracking-widest font-semibold bg-[#D71920] hover:bg-[#b5141a] text-white transition"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <CartDrawer />

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-[#0B0B0B] border-t border-white/10 py-8 px-4 text-xs text-[#858585]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2">
            <Car className="w-4 h-4 text-[#D71920]" />
            <span className="text-white font-bold tracking-widest">CARPESO AUTOMOTIVE</span>
          </div>
          <p>Company-Exclusive Showroom, Parts & Service Operations</p>
        </div>
      </footer>
    </div>
  );
}
