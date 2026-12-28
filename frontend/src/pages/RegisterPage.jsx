import { useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { BrandLogo } from "../components/BrandLogo";
import { VerifyEmailScreen } from "../components/VerifyEmailScreen";
import { PasswordStrengthMeter } from "../components/PasswordStrengthMeter";

export function RegisterPage() {
  const { register, user } = useAuth();
  const { state } = useLocation();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [verification, setVerification] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match. Please re-enter and try again.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await register({
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        password,
      });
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

  if (user) {
    const from = state?.from && !state.from.startsWith("/manage") ? state.from : "/";
    return <Navigate to={user.user_type === "employee" ? "/manage" : from} replace />;
  }

  return (
    <div className="min-h-screen bg-[#0D0D0F] text-white grid lg:grid-cols-12 animate-page-enter">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-[#131317] border-r border-white/10 p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#D71920] via-[#D71920]/60 to-transparent" />

        <div>
          <Link to="/" className="inline-block">
            <BrandLogo variant="dark" size="lg" />
          </Link>
        </div>

        <div className="space-y-4 max-w-sm">
          <div className="text-[11px] font-semibold uppercase tracking-widest text-[#D71920]">
            Customer Membership
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight leading-tight">
            Your garage, reservations, and track-day parts in one place.
          </h1>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Create an account to lock showroom units, schedule private test drives, order genuine
            parts, and track every preparation milestone live.
          </p>
        </div>

        <div className="text-[11px] text-zinc-500 border-t border-white/10 pt-5">
          Employee accounts are provisioned exclusively by CARPESO Administration.
        </div>
      </div>

      {/* Right Registration Form */}
      <div className="lg:col-span-7 flex flex-col justify-center px-6 sm:px-12 py-10">
        <div className="w-full max-w-md mx-auto space-y-6">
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
              Create your account
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Register as a CARPESO customer to reserve vehicles and order parts.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-[#D71920]/15 border border-[#D71920]/50 text-xs text-red-200 leading-relaxed"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Juan Dela Cruz"
                className="w-full rounded-lg bg-[#16161A] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D71920] transition"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg bg-[#16161A] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D71920] transition"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0917 000 0000"
                  className="w-full rounded-lg bg-[#16161A] border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D71920] transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">Password *</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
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
              <PasswordStrengthMeter password={password} />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1">
                Confirm Password *
              </label>
              <div className="relative">
                <input
                  type={showConfirm ? "text" : "password"}
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full rounded-lg bg-[#16161A] border border-white/10 pl-3.5 pr-10 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D71920] transition"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  aria-label={showConfirm ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition cursor-pointer"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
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
                  Creating your account...
                </>
              ) : (
                "Create Account"
              )}
            </button>
          </form>

          <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-zinc-400">
            <span>Already have an account?</span>
            <Link to="/login" state={state} className="font-semibold text-white hover:text-[#D71920] transition">
              Sign in instead →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
