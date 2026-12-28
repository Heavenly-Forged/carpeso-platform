import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { BrandLogo } from "../components/BrandLogo";
import { VerifyEmailScreen } from "../components/VerifyEmailScreen";

export function LoginPage() {
  const { login, user } = useAuth();
  const { state } = useLocation();
  const from = state?.from || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [verification, setVerification] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const result = await login(email.trim(), password);
      if (result.verification_required) {
        setVerification(result);
        setSubmitting(false);
      }
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  // Checked before the redirect below, so the welcome message stays until the customer continues
  if (verification) {
    return <VerifyEmailScreen verification={verification} onClose={() => setVerification(null)} />;
  }

  // Runs after signing in, and for anyone who opens this page already signed in
  if (user) {
    const home = user.user_type === "employee" ? "/manage" : "/";
    const fromFitsPortal = from && from.startsWith("/manage") === (user.user_type === "employee");
    return <Navigate to={fromFitsPortal ? from : home} replace />;
  }

  return (
    <div className="min-h-screen bg-[#0D0D0F] text-white grid lg:grid-cols-12 animate-page-enter">
      {/* Left Brand Showcase Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-[#131317] border-r border-white/10 p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#D71920] via-[#D71920]/60 to-transparent" />

        <div>
          <Link to="/" className="inline-block">
            <BrandLogo variant="dark" size="lg" />
          </Link>
        </div>

        <div className="space-y-5 max-w-sm">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[11px] font-medium text-zinc-300">
            <ShieldCheck className="w-3.5 h-3.5 text-[#D71920]" />
            Unified Showroom & Operations Access
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight leading-tight">
            Precision vehicles, track-tested parts, and seamless ownership.
          </h1>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Sign in to manage vehicle reservations, test-drive schedules, parts orders, official VAT
            receipts, or internal dealership operations.
          </p>
        </div>

        <div className="text-[11px] text-zinc-500 flex items-center justify-between border-t border-white/10 pt-5">
          <span>CARPESO Automotive Group</span>
          <span className="font-mono">QC · PH</span>
        </div>
      </div>

      {/* Right Sign-In Form */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 sm:px-12 py-12">
        <div className="w-full max-w-md mx-auto space-y-8">
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Showroom
            </Link>
            <div className="lg:hidden">
              <BrandLogo variant="dark" size="sm" />
            </div>
          </div>

          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome back
            </h2>
            <p className="text-xs text-zinc-400 mt-1.5">
              Enter your credentials to access your CARPESO account.
            </p>
          </div>

          {from && !error && (
            <div className="p-3.5 rounded-lg bg-white/5 border border-white/15 text-xs text-zinc-300">
              Please sign in to continue where you left off.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-[#D71920]/15 border border-[#D71920]/50 text-xs text-red-200 leading-relaxed"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@carpeso.com"
                className="w-full rounded-lg bg-[#16161A] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D71920] transition"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-zinc-300">Password</label>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-lg bg-[#16161A] border border-white/10 pl-3.5 pr-10 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D71920] transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-3 rounded-lg bg-[#D71920] hover:bg-[#b8141a] disabled:opacity-60 text-xs font-bold uppercase tracking-wider text-white flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Signing you in...
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-400">
            <span>New to CARPESO?</span>
            <Link to="/register" state={state} className="font-semibold text-white hover:text-[#D71920] transition">
              Create a customer account →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
