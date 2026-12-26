import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Calendar, CheckCircle2, Lock, ShieldAlert, X } from "lucide-react";
import { apiRequest } from "../services/api";
import { useAuth } from "../context/AuthContext";

export function VehicleDetailPage() {
  const { vehicleId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [vehicle, setVehicle] = useState(null);
  const [activeImage, setActiveImage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Reservation modal
  const [showReserveModal, setShowReserveModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [reserveNotes, setReserveNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  // Appointment modal
  const [showAptModal, setShowAptModal] = useState(false);
  const [aptType, setAptType] = useState("test_drive");
  const [scheduledAt, setScheduledAt] = useState("");
  const [aptNotes, setAptNotes] = useState("");

  function loadVehicle() {
    setLoading(true);
    apiRequest(`/catalog/vehicles/${vehicleId}`)
      .then((data) => {
        setVehicle(data);
        setActiveImage(data.images[0]?.image_url || "");
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadVehicle();
  }, [vehicleId]);

  function openBookingModal(type) {
    if (!user) {
      navigate("/login");
      return;
    }
    setModalError("");
    if (type === "reserve") setShowReserveModal(true);
    if (type === "appointment") setShowAptModal(true);
  }

  async function handleReserveSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setModalError("");
    try {
      await apiRequest("/sales/my/reservations", {
        method: "POST",
        body: JSON.stringify({
          vehicle_id: vehicle.id,
          preferred_payment_method: paymentMethod,
          customer_notes: reserveNotes || null,
        }),
      });
      setShowReserveModal(false);
      navigate("/my-bookings");
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAppointmentSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setModalError("");
    try {
      await apiRequest("/sales/my/appointments", {
        method: "POST",
        body: JSON.stringify({
          vehicle_id: vehicle.id,
          appointment_type: aptType,
          scheduled_at: new Date(scheduledAt).toISOString(),
          customer_notes: aptNotes || null,
        }),
      });
      setShowAptModal(false);
      navigate("/my-bookings");
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-xs uppercase tracking-widest text-[#858585]">
        Loading Vehicle Dossier...
      </div>
    );
  }

  if (error || !vehicle) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-xs text-[#D71920]">
        {error || "Vehicle not found."}
      </div>
    );
  }

  const isAvailable = vehicle.status === "available";
  const isCustomer = !user || user.user_type === "customer";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <Link
        to="/vehicles"
        className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-[#858585] hover:text-white"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Showroom
      </Link>

      <div className="grid lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-3">
          <div className="aspect-[16/10] bg-[#1C1C1C] border border-white/10 overflow-hidden">
            {activeImage ? (
              <img
                src={activeImage}
                alt={`${vehicle.brand} ${vehicle.model}`}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-[#858585]">
                No Image Available
              </div>
            )}
          </div>

          {vehicle.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {vehicle.images.map((img) => (
                <button
                  key={img.id}
                  onClick={() => setActiveImage(img.image_url)}
                  className={`w-24 h-16 border overflow-hidden shrink-0 cursor-pointer ${
                    activeImage === img.image_url ? "border-[#D71920]" : "border-white/15 opacity-70"
                  }`}
                >
                  <img src={img.image_url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#1C1C1C] border border-white/10 p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-center justify-between text-xs uppercase tracking-widest text-[#858585]">
              <span>
                {vehicle.year} · {vehicle.category} ·{" "}
                {vehicle.condition === "brand_new" ? "Brand New" : "Certified Second-Hand"}
              </span>
              <span className="font-mono">{vehicle.sku}</span>
            </div>

            <h1 className="text-3xl font-black uppercase tracking-tight mt-2">
              {vehicle.brand} {vehicle.model}
            </h1>

            <div className="mt-4 text-2xl font-black text-[#D71920]">
              PHP {Number(vehicle.price).toLocaleString()}
            </div>

            <div className="mt-3 inline-flex items-center gap-1.5 text-xs uppercase tracking-wider">
              {isAvailable ? (
                <span className="text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" /> Available for Reservation
                </span>
              ) : (
                <span className="text-amber-400 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" /> Currently {vehicle.status}
                </span>
              )}
            </div>

            {vehicle.description && (
              <p className="mt-5 text-xs text-[#858585] leading-relaxed">{vehicle.description}</p>
            )}

            {Object.keys(vehicle.specs || {}).length > 0 && (
              <div className="mt-6 pt-5 border-t border-white/10">
                <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#858585] mb-3">
                  Technical Specifications
                </h3>
                <dl className="grid grid-cols-2 gap-3 text-xs">
                  {Object.entries(vehicle.specs).map(([k, val]) => (
                    <div key={k} className="bg-[#111111] p-2.5 border border-white/5">
                      <dt className="text-[10px] uppercase tracking-wider text-[#858585]">
                        {k.replace("_", " ")}
                      </dt>
                      <dd className="font-semibold text-white mt-0.5">{String(val)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-white/10 space-y-2.5">
            {isCustomer ? (
              <>
                <button
                  disabled={!isAvailable}
                  onClick={() => openBookingModal("reserve")}
                  className="w-full py-3.5 bg-[#D71920] hover:bg-[#b5141a] disabled:opacity-40 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <Lock className="w-4 h-4" />
                  {isAvailable ? "Reserve This Vehicle" : `Unit ${vehicle.status.toUpperCase()}`}
                </button>

                <button
                  disabled={vehicle.status === "sold"}
                  onClick={() => openBookingModal("appointment")}
                  className="w-full py-3 bg-[#111111] hover:bg-white/10 border border-white/15 disabled:opacity-40 text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <Calendar className="w-4 h-4 text-[#D71920]" />
                  Book Viewing / Test Drive
                </button>
              </>
            ) : (
              <div className="p-3 bg-[#111111] border border-white/10 text-[11px] text-[#858585] text-center">
                Signed in as staff ({user.email}). Customer accounts can place reservations here.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reserve Vehicle Modal */}
      {showReserveModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#1C1C1C] border border-white/15 w-full max-w-md p-6 text-xs">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-white/10">
              <h3 className="text-sm font-black uppercase tracking-wider">Lock Vehicle Reservation</h3>
              <button onClick={() => setShowReserveModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="mb-3 p-2.5 bg-[#D71920]/20 border border-[#D71920] text-white">
                {modalError}
              </div>
            )}

            <div className="bg-[#111111] p-3 border border-white/10 mb-4">
              <div className="font-bold text-white">
                {vehicle.year} {vehicle.brand} {vehicle.model}
              </div>
              <div className="text-[#858585] mt-0.5">
                Unit Price: PHP {Number(vehicle.price).toLocaleString()} · Reservation Hold Fee:{" "}
                <span className="text-[#D71920] font-bold">PHP 10,000</span>
              </div>
            </div>

            <form onSubmit={handleReserveSubmit} className="space-y-4">
              <div>
                <label className="block uppercase tracking-wider text-[#858585] mb-1.5">
                  Preferred Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full bg-[#111111] border border-white/15 px-3 py-2.5 text-white"
                >
                  <option value="bank_transfer">Bank Transfer / Online Deposit</option>
                  <option value="cash">Showroom Cash Payment</option>
                  <option value="financing">In-House / Bank Financing</option>
                </select>
              </div>

              <div>
                <label className="block uppercase tracking-wider text-[#858585] mb-1.5">
                  Notes for Sales Advisor (Optional)
                </label>
                <textarea
                  rows={3}
                  value={reserveNotes}
                  onChange={(e) => setReserveNotes(e.target.value)}
                  placeholder="Preferred color options, trade-in inquiry, or target release date..."
                  className="w-full bg-[#111111] border border-white/15 px-3 py-2 text-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#D71920] hover:bg-[#b5141a] font-bold uppercase tracking-widest cursor-pointer"
              >
                {submitting ? "Locking Unit..." : "Confirm Reservation"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Book Viewing / Test Drive Modal */}
      {showAptModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#1C1C1C] border border-white/15 w-full max-w-md p-6 text-xs">
            <div className="flex justify-between items-center pb-3 mb-4 border-b border-white/10">
              <h3 className="text-sm font-black uppercase tracking-wider">
                Schedule Viewing / Test Drive
              </h3>
              <button onClick={() => setShowAptModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div className="mb-3 p-2.5 bg-[#D71920]/20 border border-[#D71920] text-white">
                {modalError}
              </div>
            )}

            <form onSubmit={handleAppointmentSubmit} className="space-y-4">
              <div>
                <label className="block uppercase tracking-wider text-[#858585] mb-1.5">
                  Appointment Type
                </label>
                <select
                  value={aptType}
                  onChange={(e) => setAptType(e.target.value)}
                  className="w-full bg-[#111111] border border-white/15 px-3 py-2.5 text-white"
                >
                  <option value="test_drive">Test Drive (Requires Valid Driver's License)</option>
                  <option value="viewing">Showroom Walkaround & Inspection</option>
                </select>
              </div>

              <div>
                <label className="block uppercase tracking-wider text-[#858585] mb-1.5">
                  Preferred Date & Time *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    required
                    min={new Date().toISOString().split("T")[0]}
                    value={(scheduledAt || "").split("T")[0] || ""}
                    onChange={(e) => {
                      const timePart = (scheduledAt || "").split("T")[1] || "10:00";
                      setScheduledAt(e.target.value ? `${e.target.value}T${timePart}` : "");
                    }}
                    className="w-full bg-[#111111] border border-white/15 px-3 py-2.5 text-white [color-scheme:dark]"
                  />
                  <select
                    required
                    value={(scheduledAt || "").split("T")[1] || "10:00"}
                    onChange={(e) => {
                      const datePart =
                        (scheduledAt || "").split("T")[0] ||
                        new Date(Date.now() + 86400000).toISOString().split("T")[0];
                      setScheduledAt(`${datePart}T${e.target.value}`);
                    }}
                    className="w-full bg-[#111111] border border-white/15 px-3 py-2.5 text-white"
                  >
                    <option value="09:00">09:00 AM</option>
                    <option value="10:00">10:00 AM</option>
                    <option value="11:00">11:00 AM</option>
                    <option value="13:00">01:00 PM</option>
                    <option value="14:00">02:00 PM</option>
                    <option value="15:00">03:00 PM</option>
                    <option value="16:00">04:00 PM</option>
                    <option value="17:00">05:00 PM</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block uppercase tracking-wider text-[#858585] mb-1.5">
                  Additional Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={aptNotes}
                  onChange={(e) => setAptNotes(e.target.value)}
                  placeholder="Any specific questions before your visit..."
                  className="w-full bg-[#111111] border border-white/15 px-3 py-2 text-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#D71920] hover:bg-[#b5141a] font-bold uppercase tracking-widest cursor-pointer"
              >
                {submitting ? "Submitting..." : "Book Appointment"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
