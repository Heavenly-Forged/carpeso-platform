import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const loggedInUser = await login(email, password);
      navigate(loggedInUser.user_type === "employee" ? "/manage" : "/");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#111111] text-white flex items-center justify-center px-4">
      <div className="w-full max-w-md bg-[#1C1C1C] border border-white/10 p-8">
        <div className="mb-8">
          <Link to="/" className="inline-flex items-center gap-2 mb-4">
            <span className="w-7 h-7 bg-[#D71920] flex items-center justify-center font-black text-sm">
              C
            </span>
            <span className="font-extrabold tracking-[0.2em] text-base">
              CAR<span className="text-[#D71920]">PESO</span>
            </span>
          </Link>
          <h1 className="text-2xl font-black uppercase tracking-tight">Sign In</h1>
          <p className="text-xs text-[#858585] mt-1">
            Access your CARPESO garage, orders, or internal workspace.
          </p>
        </div>

        {error && (
          <div className="mb-5 p-3 bg-[#D71920]/15 border border-[#D71920] text-xs text-white">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] uppercase tracking-widest text-[#858585] mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-[#111111] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#D71920]"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-widest text-[#858585] mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full bg-[#111111] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#D71920]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#D71920] hover:bg-[#b5141a] disabled:opacity-50 text-xs font-bold uppercase tracking-widest transition cursor-pointer"
          >
            {submitting ? "Authenticating..." : "Enter CARPESO"}
          </button>
        </form>

        <p className="mt-6 text-xs text-[#858585] text-center">
          New customer?{" "}
          <Link to="/register" className="text-white underline hover:text-[#D71920]">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
