import { useState } from "react";
import { Loader2 } from "lucide-react";
import { apiRequest } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { formatDate } from "../../utils/format";
import { PasswordStrengthMeter } from "../PasswordStrengthMeter";

const FIELD =
  "w-full rounded-lg bg-[#0F0F12] border border-white/15 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D71920]";
const BUTTON =
  "inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#D71920] hover:bg-[#b8141a] disabled:opacity-50 text-xs font-semibold transition cursor-pointer disabled:cursor-not-allowed";
const NO_PASSWORDS = { current: "", next: "", confirm: "" };

function toForm(user) {
  return {
    full_name: user.full_name || "",
    phone: user.phone || "",
    address: user.address || "",
    city: user.city || "",
  };
}

function Field({ label, children }) {
  return (
    <label className="block text-xs">
      <span className="block font-medium text-zinc-300 mb-1.5">{label}</span>
      {children}
    </label>
  );
}

function Message({ message }) {
  if (!message) return null;
  return (
    <p role="status" className={`text-xs ${message.ok ? "text-emerald-300" : "text-red-300"}`}>
      {message.text}
    </p>
  );
}

export function ProfilePanel() {
  const { user, updateUser } = useAuth();
  const [form, setForm] = useState(() => toForm(user));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [passwords, setPasswords] = useState(NO_PASSWORDS);
  const [changing, setChanging] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState(null);

  const saved = toForm(user);
  const dirty = Object.keys(form).some((key) => form[key].trim() !== saved[key]);
  const bind = (key) => ({
    value: form[key],
    onChange: (e) => {
      setForm({ ...form, [key]: e.target.value });
      setMessage(null);
    },
  });
  const bindPassword = (key) => ({
    type: "password",
    required: true,
    value: passwords[key],
    onChange: (e) => setPasswords({ ...passwords, [key]: e.target.value }),
  });

  async function saveProfile(e) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const updated = await apiRequest("/auth/me", { method: "PATCH", body: JSON.stringify(form) });
      updateUser(updated);
      setForm(toForm(updated));
      setMessage({ ok: true, text: "Your profile has been updated." });
    } catch (err) {
      setMessage({ ok: false, text: err.message });
    } finally {
      setSaving(false);
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    if (passwords.next !== passwords.confirm) {
      setPasswordMessage({ ok: false, text: "The new passwords do not match." });
      return;
    }
    setChanging(true);
    setPasswordMessage(null);
    try {
      await apiRequest("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password: passwords.current, new_password: passwords.next }),
      });
      setPasswords(NO_PASSWORDS);
      setPasswordMessage({ ok: true, text: "Your password has been changed." });
    } catch (err) {
      setPasswordMessage({ ok: false, text: err.message });
    } finally {
      setChanging(false);
    }
  }

  return (
    <div className="grid lg:grid-cols-5 gap-5 items-start">
      <form onSubmit={saveProfile} className="lg:col-span-3 rounded-xl bg-[#141418] border border-white/10 p-5 space-y-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-full bg-[#D71920]/20 border border-[#D71920]/40 flex items-center justify-center font-display text-lg font-bold text-[#D71920] shrink-0">
            {user.full_name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold truncate">{user.full_name}</h2>
            <p className="text-xs text-zinc-400">Customer since {formatDate(user.created_at)}</p>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Full name">
            <input required minLength={2} maxLength={150} autoComplete="name" className={FIELD} {...bind("full_name")} />
          </Field>
          <Field label="Mobile number">
            <input type="tel" maxLength={30} autoComplete="tel" placeholder="0917 000 0000" className={FIELD} {...bind("phone")} />
          </Field>
        </div>
        <Field label="Email address (used to sign in, cannot be changed here)">
          <input disabled value={user.email} className={`${FIELD} opacity-60`} />
        </Field>
        <Field label="Street address">
          <input maxLength={500} autoComplete="street-address" placeholder="House no., street, barangay" className={FIELD} {...bind("address")} />
        </Field>
        <Field label="City">
          <input maxLength={100} autoComplete="address-level2" className={FIELD} {...bind("city")} />
        </Field>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving || !dirty} className={BUTTON}>
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Save changes
          </button>
          <Message message={message} />
        </div>
      </form>

      <form onSubmit={changePassword} className="lg:col-span-2 rounded-xl bg-[#141418] border border-white/10 p-5 space-y-4">
        <h2 className="font-display text-lg font-bold">Change password</h2>
        <Field label="Current password">
          <input autoComplete="current-password" className={FIELD} {...bindPassword("current")} />
        </Field>
        <Field label="New password">
          <input autoComplete="new-password" minLength={8} maxLength={128} className={FIELD} {...bindPassword("next")} />
        </Field>
        <PasswordStrengthMeter password={passwords.next} />
        <Field label="Confirm new password">
          <input autoComplete="new-password" className={FIELD} {...bindPassword("confirm")} />
        </Field>
        <button type="submit" disabled={changing} className={BUTTON}>
          {changing && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Update password
        </button>
        <Message message={passwordMessage} />
      </form>
    </div>
  );
}
