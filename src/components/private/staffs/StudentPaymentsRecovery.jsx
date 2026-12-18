import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { Icon } from "@iconify/react";

function toDatetimeLocal(dateInput) {
  if (!dateInput) return "";
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

const EMPTY_PAYMENTS = [];

export default function StudentPaymentsRecovery({
  studentEmail,
  studentTel,
  initialPayments = EMPTY_PAYMENTS,
  studentId,
  API_BASE_URL,
  token,
  apiPrefix,
  isPreview,
  onRecovered,
}) {
  const [payments, setPayments] = useState(() =>
    Array.isArray(initialPayments) ? initialPayments : EMPTY_PAYMENTS
  );
  const [loading, setLoading] = useState(true);
  const [recoveringId, setRecoveringId] = useState(null);
  const [gatewayRef, setGatewayRef] = useState("");
  const [reason, setReason] = useState("");
  const [paidAt, setPaidAt] = useState("");
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const initialPaymentsRef = useRef(initialPayments);
  initialPaymentsRef.current = initialPayments;
  const initialCount = Array.isArray(initialPayments) ? initialPayments.length : 0;

  useEffect(() => {
    let active = true;
    const baseline = Array.isArray(initialPaymentsRef.current)
      ? initialPaymentsRef.current
      : EMPTY_PAYMENTS;
    const searchTerm = (studentEmail || studentTel || "").trim();

    if (apiPrefix !== "admin" || !searchTerm) {
      setError(null);
      setPayments(baseline);
      setLoading(false);
      return () => {
        active = false;
      };
    }

    const fetchPayments = async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await axios.get(
          `${API_BASE_URL}/api/${apiPrefix}/payments/registration-recovery/search?search=${encodeURIComponent(searchTerm)}`,
          {
            headers: { Authorization: `Bearer ${token}` },
            timeout: 15000,
          }
        );
        if (!active) return;

        const rawList = res.data?.payments || res.data?.data || [];
        const matched = Array.isArray(rawList)
          ? rawList.filter((p) => {
              const pStudentId = p?.student_id ?? p?.student?.id;
              return !studentId || !pStudentId || Number(pStudentId) === Number(studentId);
            })
          : [];

        // Merge searched recovery records with baseline student payments by id (preferring freshest search row)
        const byId = new Map();
        baseline.forEach((p) => {
          if (p?.id != null) byId.set(Number(p.id), p);
        });
        matched.forEach((p) => {
          if (p?.id != null) byId.set(Number(p.id), p);
        });
        const merged = Array.from(byId.values()).sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
        setPayments(merged.length > 0 ? merged : matched);
      } catch (err) {
        if (!active) return;
        console.error("Failed to fetch payments for recovery", err);
        setPayments(baseline);
        if (baseline.length === 0) {
          setError(err?.response?.data?.message || "Could not load payment history.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchPayments();
    return () => {
      active = false;
    };
  }, [studentEmail, studentTel, studentId, initialCount, API_BASE_URL, token, apiPrefix]);

  const handleRecover = async (paymentId) => {
    if (!gatewayRef || !reason) {
       setError("Gateway Reference and Reason are required.");
       return;
    }
    setError(null);
    setSuccess(null);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/${apiPrefix}/payments/${paymentId}/registration-recovery`,
        { 
          gateway_reference: gatewayRef, 
          reason,
          paid_at: paidAt ? new Date(paidAt).toISOString() : null,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSuccess(res.data?.message || "Recovery successful");
      setRecoveringId(null);
      // Update local state to reflect success
      setPayments(prev => prev.map(p => p.id === paymentId ? { ...p, status: 'successful' } : p));
      if (onRecovered) onRecovered(res.data);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || "Failed to recover payment");
    }
  };

  if (loading) return <div className="text-sm text-gray-500">Loading payments...</div>;

  return (
    <div className="space-y-4">
      {error && <div className="p-3 bg-red-50 text-red-600 text-xs rounded-xl font-bold">{error}</div>}
      {success && <div className="p-3 bg-green-50 text-green-600 text-xs rounded-xl font-bold">{success}</div>}

      {payments.length === 0 ? (
        <div className="text-sm text-gray-500 p-4 bg-gray-50 dark:bg-gray-800 rounded-xl">No payments found for this student.</div>
      ) : (
        payments.map(payment => (
        <div key={payment.id} className="p-4 bg-gray-50 dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 flex flex-col gap-3">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-sm font-black text-[#0F2843] dark:text-white">
                Payment #{payment.id} - ₦{parseFloat(payment.amount).toLocaleString()}
              </p>
              <p className="text-xs text-gray-500 font-semibold mt-1">
                Ref: {payment.gateway_reference || "N/A"} • Date: {new Date(payment.created_at).toLocaleDateString()}
              </p>
            </div>
            <div className={`px-2.5 py-1 text-[10px] font-black uppercase tracking-widest rounded-lg ${
              payment.status === 'successful' ? 'bg-green-100 text-green-600' :
              payment.status === 'pending' ? 'bg-orange-100 text-orange-600' : 'bg-gray-200 text-gray-600'
            }`}>
              {payment.status}
            </div>
          </div>
          
          {/* Recovery UI for Pending/Failed Payments */}
          {!isPreview && payment.status !== 'successful' && apiPrefix === 'admin' && (
            <div className="mt-2 pt-3 border-t border-gray-200 dark:border-gray-700">
              {recoveringId === payment.id ? (
                <div className="flex flex-col gap-2.5 p-3 bg-white dark:bg-gray-700/50 rounded-xl border border-gray-200 dark:border-gray-600">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase text-[#0F2843] dark:text-white">
                      Confirm Recovery & Timestamps
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Verified at: {new Date().toLocaleTimeString()}
                    </span>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase mb-1">
                      Student Payment Date & Time (When Student Paid)
                    </label>
                    <input
                      type="datetime-local"
                      value={paidAt}
                      onChange={e => setPaidAt(e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-black dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase mb-1">
                      Gateway Reference
                    </label>
                    <input
                      type="text"
                      placeholder="Enter Gateway Reference (e.g. from Paystack)"
                      value={gatewayRef}
                      onChange={e => setGatewayRef(e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-black dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 dark:text-gray-400 uppercase mb-1">
                      Reason for Recovery
                    </label>
                    <input
                      type="text"
                      placeholder="Reason for manual recovery (e.g. Confirmed on Paystack dashboard)"
                      value={reason}
                      onChange={e => setReason(e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-black dark:text-white"
                    />
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button 
                      onClick={() => handleRecover(payment.id)}
                      className="px-3 py-1.5 bg-[#0F2843] text-white text-xs font-bold rounded-lg hover:opacity-90 transition-all"
                    >
                      Confirm Recovery
                    </button>
                    <button 
                      onClick={() => { setRecoveringId(null); setError(null); }}
                      className="px-3 py-1.5 bg-gray-200 text-gray-700 text-xs font-bold rounded-lg hover:bg-gray-300 transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button 
                  onClick={() => {
                    setRecoveringId(payment.id);
                    setGatewayRef(payment.gateway_reference || "");
                    setReason("");
                    setError(null);
                    setPaidAt(toDatetimeLocal(payment.paid_at || payment.meta?.bank_transfer?.claimed_paid_at || payment.created_at || new Date()));
                  }}
                  className="text-[11px] font-black uppercase text-[#BB9E7F] hover:text-[#0F2843] transition-colors flex items-center gap-1"
                >
                  <Icon icon="heroicons:arrow-path" className="w-3.5 h-3.5" />
                  Recover Payment
                </button>
              )}
            </div>
          )}
        </div>
        ))
      )}
    </div>
  );
}
