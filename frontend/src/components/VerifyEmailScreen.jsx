import { useEffect, useState } from "react";
import { AlertTriangle, ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { BrandLogo } from "./BrandLogo";
import { WelcomeScreen } from "./WelcomeScreen";

/** Asks for the 6-digit code emailed after sign-up, or at sign-in when it was never entered. */
export function VerifyEmailScreen({ verification, onClose }) {
  const { verifyEmail, resendCode } = useAuth();
  const [token, setToken] = useState(verification.verification_token);
  const [code, setCode] = useState("");
  const [error, setError] = useState(verification.problem || "");
  const [notice, setNotice] = useState("");
  const [wait, setWait] = useState(verification.resend_in);
  const [busy, setBusy] = useState(""); // "" | "verify" | "resend"
  const [expired, setExpired] = useState(false);
  const [emailSent, setEmailSent] = useState(!verification.problem);
  const [verifiedUser, setVerifiedUser] = useState(null);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  function showProblem(err) {
    setError(err.message);
    setNotice("");
    setExpired(err.status === 410);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setBusy("verify");
    try {
      setVerifiedUser(await verifyEmail(token, code));
    } catch (err) {
      showProblem(err);
      setCode("");
      setBusy("");
    }
  }

  async function handleResend() {
    setError("");
    setBusy("resend");
    try {
      const next = await resendCode(token);
      setToken(next.verification_token);
      setWait(next.resend_in);
      setCode("");
      setEmailSent(true);
      setNotice("A new code is on its way. Only the newest code works.");
    } catch (err) {
      showProblem(err);
    }
    setBusy("");
  }

  // The customer is already signed in here; closing lets the page behind redirect them
  if (verifiedUser) return <WelcomeScreen user={verifiedUser} onContinue={onClose} />;

  return (
    <div className="min-h-screen bg-[#0D0D0F] text-white flex flex-col items-center justify-center px-6 py-10 animate-page-enter">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 py-2 text-xs font-medium text-zinc-400 hover:text-white transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          <BrandLogo variant="dark" size="sm" />
        </div>

        <div>
          <MailCheck className="w-8 h-8 text-[#D71920] mb-4" aria-hidden="true" />
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Verify your email</h1>
          <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
            Enter the 6-digit code for{" "}
            <span className="text-white font-medium break-all">{verification.email}</span>. It works for 10
            minutes.
          </p>
        </div>

        {emailSent && !expired && (
          <div className="flex gap-3 p-4 rounded-lg bg-amber-400/10 border border-amber-400/50">
            <AlertTriangle className="w-5 h-5 shrink-0 text-amber-300" aria-hidden="true" />
            <div className="leading-relaxed">
              <p className="text-sm font-semibold text-amber-200">Check your SPAM or Junk folder</p>
              <p className="text-xs text-amber-100/80 mt-1">
                Our email often lands there. Look for "CARPESO verification code" and mark it as "Not spam" so
                you don't miss future emails. It can take a minute or two to arrive.
              </p>
            </div>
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
        {notice && !error && (
          <div
            role="status"
            className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-200 leading-relaxed"
          >
            {notice}
          </div>
        )}

        {expired ? (
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-lg bg-[#D71920] hover:bg-[#b8141a] text-sm font-semibold transition cursor-pointer"
          >
            Go back
          </button>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="email-code" className="block text-xs font-medium text-zinc-300 mb-1">
                  Verification code
                </label>
                <input
                  id="email-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  autoFocus
                  required
                  pattern="[0-9]{6}"
                  title="Enter the 6 digits from the email"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  className="w-full rounded-lg bg-[#16161A] border border-white/10 px-3.5 py-3 text-center text-2xl font-mono tracking-[0.4em] text-white placeholder:text-zinc-700 focus:outline-none focus:border-[#D71920] transition"
                />
              </div>
              <button
                type="submit"
                disabled={Boolean(busy) || code.length !== 6}
                className="w-full py-3 rounded-lg bg-[#D71920] hover:bg-[#b8141a] disabled:opacity-60 text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
              >
                {busy === "verify" && <Loader2 className="w-4 h-4 animate-spin" />}
                {busy === "verify" ? "Verifying..." : "Verify email"}
              </button>
            </form>

            <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <span>Didn't get a code?</span>
              <button
                type="button"
                onClick={handleResend}
                disabled={Boolean(busy) || wait > 0}
                className="py-2 font-semibold text-white hover:text-[#D71920] disabled:text-zinc-500 transition cursor-pointer disabled:cursor-not-allowed"
              >
                {busy === "resend" ? "Sending..." : wait > 0 ? `Send again in ${wait}s` : "Send a new code"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
