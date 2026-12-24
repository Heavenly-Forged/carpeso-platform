import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    city: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await register(form);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#111111] text-white flex items-center justify-center px-4 py-12">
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
          <h1 className="text-2xl font-black uppercase tracking-tight">Customer Registration</h1>
          <p className="text-xs text-[#858585] mt-1">
            Reserve vehicles, book test drives, and track your builds.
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
              Full Name
            </label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => updateField("full_name", e.target.value)}
              placeholder="Juan Dela Cruz"
              className="w-full bg-[#111111] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#D71920]"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-widest text-[#858585] mb-1.5">
              Email Address
            </label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => updateField("email", e.target.value)}
              placeholder="juan@example.com"
              className="w-full bg-[#111111] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#D71920]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] uppercase tracking-widest text-[#858585] mb-1.5">
                Phone
              </label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="+63 917..."
                className="w-full bg-[#111111] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#D71920]"
              />
            </div>
            <div>
              <label className="block text-[11px] uppercase tracking-widest text-[#858585] mb-1.5">
                City
              </label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => updateField("city", e.target.value)}
                placeholder="Quezon City"
                className="w-full bg-[#111111] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#D71920]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-widest text-[#858585] mb-1.5">
              Password (min 8 chars)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={form.password}
              onChange={(e) => updateField("password", e.target.value)}
              placeholder="••••••••"
              className="w-full bg-[#111111] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#D71920]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 bg-[#D71920] hover:bg-[#b5141a] disabled:opacity-50 text-xs font-bold uppercase tracking-widest transition cursor-pointer"
          >
            {submitting ? "Creating Account..." : "Create Customer Account"}
          </button>
        </form>

        <p className="mt-6 text-xs text-[#858585] text-center">
          Already registered?{" "}
          <Link to="/login" className="text-white underline hover:text-[#D71920]">
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}
