import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Copy, Info, Loader2, Upload } from "lucide-react";
import { apiRequest } from "../../services/api";
import { PAYMENT_METHODS, localDateString, peso } from "../../utils/format";
import { Modal } from "../Modal";

const MAX_BYTES = 5 * 1024 * 1024;
const FILE_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const FIELD =
  "w-full rounded-lg bg-[#0F0F12] border border-white/15 px-3 py-2.5 text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#D71920]";
const ONLINE = ["bank_transfer", "gcash"];

function CopyRow({ label, value, copyValue }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(copyValue ?? value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="min-w-0">
        <div className="text-[11px] text-zinc-400">{label}</div>
        <div className="font-mono text-sm font-bold break-all">{value}</div>
      </div>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy ${label}`}
        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-[11px] font-semibold transition cursor-pointer"
      >
        {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

/**
 * Step 1 explains where, how and how much to pay; step 2 collects the proof.
 * `target`: { type, id, code, label, amountDue, method }
 * `editing`: a pending submission being corrected
 * `previous`: a rejected submission used to prefill a new one
 */
export function PaymentModal({ target, editing, previous, onClose, onSubmitted }) {
  const source = editing || previous;
  const [step, setStep] = useState(source ? 2 : 1);
  const [guide, setGuide] = useState(null);
  const [guideError, setGuideError] = useState("");
  const [method, setMethod] = useState(source?.payment_method || target.method || "bank_transfer");
  const [amount, setAmount] = useState(String(Number(source?.amount ?? target.amountDue)));
  const [reference, setReference] = useState(source?.reference_number || "");
  const [paymentDate, setPaymentDate] = useState(source?.payment_date || localDateString());
  const [proofUrl, setProofUrl] = useState(source?.proof_url || "");
  const [notes, setNotes] = useState(source?.notes || "");
  const [file, setFile] = useState(null);
  const [keptFile, setKeptFile] = useState(editing?.proof_file || null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest("/accounting/payment-instructions")
      .then(setGuide)
      .catch((err) => setGuideError(err.message));
  }, []);

  const channel = guide?.channels.find((c) => c.method === method);
  const isFee = target.paymentFor === "reservation_fee";
  const afterThis = Number(target.balance) - Number(target.amountDue);
  // Paying everything that is left in one go is fine too
  const differs = Number(amount) > 0 && ![Number(target.amountDue), Number(target.balance)].includes(Number(amount));

  function pickFile(e) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    if (!FILE_TYPES.includes(picked.type)) {
      setError("Please choose a JPG, PNG, WebP, or PDF file.");
    } else if (picked.size > MAX_BYTES) {
      setError("That file is larger than 5 MB. Please choose a smaller one.");
    } else {
      setError("");
      setFile(picked);
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (ONLINE.includes(method) && !file && !keptFile && !proofUrl.trim()) {
      setError("Attach your receipt, or paste a link to it.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      let fileId = keptFile?.id || null;
      if (file) {
        const form = new FormData();
        form.append("file", file);
        const uploaded = await apiRequest("/accounting/my/payment-proofs", { method: "POST", body: form });
        fileId = uploaded.id;
        // If the next request fails, a retry reuses this upload
        setKeptFile(uploaded);
        setFile(null);
      }
      const details = {
        reference_number: reference.trim(),
        amount,
        payment_method: method,
        payment_date: paymentDate || null,
        proof_url: proofUrl.trim() || null,
        proof_file_id: fileId,
        notes: notes.trim() || null,
      };
      if (editing) {
        await apiRequest(`/accounting/my/payments/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify(details),
        });
      } else {
        await apiRequest("/accounting/my/payments", {
          method: "POST",
          body: JSON.stringify({
            ...details,
            target_type: target.type,
            reservation_id: target.type === "reservation" ? target.id : null,
            part_order_id: target.type === "part_order" ? target.id : null,
          }),
        });
      }
      onSubmitted(editing ? "updated" : "submitted");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const methodPicker = (
    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Payment method">
      {Object.entries(PAYMENT_METHODS)
        .filter(([key]) => key !== "financing" || target.type === "reservation")
        .map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={method === key}
            onClick={() => setMethod(key)}
            className={`px-3 py-2.5 rounded-lg border text-left font-semibold transition cursor-pointer ${
              method === key
                ? "border-[#D71920] bg-[#D71920]/15 text-white"
                : "border-white/15 text-zinc-300 hover:border-white/30"
            }`}
          >
            {label}
          </button>
        ))}
    </div>
  );

  return (
    <Modal
      title={editing ? "Edit payment proof" : step === 1 ? "How to pay" : "Submit payment proof"}
      subtitle={`${target.code} · ${target.label}`}
      size="lg"
      onClose={() => {
        if (!saving) onClose();
      }}
    >
      {!editing && (
        <ol className="flex items-center gap-2 mb-4 text-[11px] font-semibold">
          {["Pay", "Submit proof"].map((label, i) => (
            <li key={label} className={`flex-1 pt-2 border-t-2 ${step > i ? "border-[#D71920] text-white" : "border-white/15 text-zinc-500"}`}>
              {i + 1}. {label}
            </li>
          ))}
        </ol>
      )}

      {step === 1 ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-[#D71920]/10 border border-[#D71920]/40 px-4 py-2">
            <CopyRow
              label={isFee ? "Reservation fee due now" : target.paymentFor === "balance" ? "Remaining balance due" : "Exact amount due"}
              value={peso(target.amountDue)}
              copyValue={String(Number(target.amountDue))}
            />
            {isFee && (
              <p className="pb-2 text-zinc-300 leading-relaxed">
                This holds the vehicle for you and counts toward its price. The remaining {peso(afterThis)} is due
                before the vehicle is released.
              </p>
            )}
          </div>

          <div>
            <div className="font-semibold mb-2">Choose how you will pay</div>
            {methodPicker}
          </div>

          <div>
            <div className="font-semibold mb-2">{ONLINE.includes(method) ? "Send your payment here" : "What to do"}</div>
            {ONLINE.includes(method) ? (
              guideError ? (
                <p className="text-red-300">Could not load payment details: {guideError}</p>
              ) : !guide ? (
                <div className="h-24 rounded-lg bg-white/5 animate-pulse" />
              ) : channel ? (
                <div className="rounded-xl bg-black/40 border border-white/10 px-4 py-2 divide-y divide-white/10">
                  <div className="py-2 font-semibold">{channel.label}</div>
                  <CopyRow label="Account name" value={channel.account_name} />
                  <CopyRow label="Account number" value={channel.account_number} />
                  <CopyRow label="Put this in the transfer note" value={target.code} />
                  <p className="py-2 text-zinc-400 leading-relaxed">{channel.instructions}</p>
                </div>
              ) : (
                <div className="flex gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 leading-relaxed">
                  <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    {guide.configured
                      ? `${PAYMENT_METHODS[method]} is not available right now. Please choose another method.`
                      : guide.unconfigured_notice}
                  </span>
                </div>
              )
            ) : (
              <p className="p-3 rounded-lg bg-black/40 border border-white/10 text-zinc-300 leading-relaxed">
                {method === "cash"
                  ? `Pay at the CARPESO showroom cashier and quote ${target.code}. Keep the receipt, then enter its number in the next step.`
                  : `A sales advisor will arrange your financing for ${target.code}. Once the lender releases the funds, enter the release reference in the next step.`}
              </p>
            )}
          </div>

          {guide?.payment_policy && (
            <p className="text-[11px] text-zinc-400 leading-relaxed">{guide.payment_policy}</p>
          )}

          <button
            type="button"
            onClick={() => setStep(2)}
            className="w-full py-3 rounded-lg bg-[#D71920] hover:bg-[#b8141a] font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            I've paid, submit my proof <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3.5">
          {previous?.review_notes && (
            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-200">
              Previous proof rejected: {previous.review_notes}
            </div>
          )}
          <div>
            <div className="font-medium text-zinc-300 mb-1.5">Payment method</div>
            {methodPicker}
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="block font-medium text-zinc-300 mb-1.5">Amount paid (PHP)</span>
              <input type="number" inputMode="decimal" step="0.01" min="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} className={`${FIELD} font-mono`} />
            </label>
            <label className="block">
              <span className="block font-medium text-zinc-300 mb-1.5">Date paid</span>
              <input type="date" required max={localDateString()} value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className={`${FIELD} [color-scheme:dark]`} />
            </label>
          </div>
          {differs && (
            <p className="text-amber-300">
              The amount due is {peso(target.amountDue)}. Accounting may reject a different amount unless it was
              agreed in writing.
            </p>
          )}
          <label className="block">
            <span className="block font-medium text-zinc-300 mb-1.5">Transaction / receipt number</span>
            <input required minLength={3} maxLength={80} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="From your bank, GCash, or cashier receipt" className={FIELD} />
          </label>
          <div>
            <div className="font-medium text-zinc-300 mb-1.5">
              Receipt {ONLINE.includes(method) ? "" : "(optional)"}
            </div>
            <label className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-white/25 hover:border-[#D71920] px-3 py-3 transition cursor-pointer focus-within:border-[#D71920]">
              <span className="flex items-center gap-2 min-w-0 text-zinc-300">
                <Upload className="w-4 h-4 shrink-0 text-[#D71920]" />
                <span className="truncate">
                  {file?.name || keptFile?.filename || "Choose a JPG, PNG, WebP, or PDF (max 5 MB)"}
                </span>
              </span>
              <span className="shrink-0 font-semibold">{file || keptFile ? "Replace" : "Browse"}</span>
              <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" onChange={pickFile} className="sr-only" />
            </label>
            {(file || keptFile) && (
              <button type="button" onClick={() => { setFile(null); setKeptFile(null); }} className="mt-1.5 text-zinc-400 hover:text-white underline cursor-pointer">
                Remove file
              </button>
            )}
            <input type="url" value={proofUrl} onChange={(e) => setProofUrl(e.target.value)} placeholder="Or paste a link to your receipt (https://...)" aria-label="Receipt link" className={`${FIELD} mt-2`} />
          </div>
          <label className="block">
            <span className="block font-medium text-zinc-300 mb-1.5">Notes (optional)</span>
            <textarea rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} className={FIELD} />
          </label>

          {error && (
            <p role="alert" className="p-3 rounded-lg bg-red-500/10 border border-red-500/40 text-red-200">
              {error}
            </p>
          )}

          <div className="flex gap-2 pt-1">
            {!editing && (
              <button type="button" onClick={() => setStep(1)} className="px-4 py-3 rounded-lg border border-white/15 font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> Payment details
              </button>
            )}
            <button type="submit" disabled={saving} className="flex-1 py-3 rounded-lg bg-[#D71920] hover:bg-[#b8141a] disabled:opacity-60 font-bold flex items-center justify-center gap-2 transition cursor-pointer">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {saving ? "Sending..." : editing ? "Save changes" : "Submit proof"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
