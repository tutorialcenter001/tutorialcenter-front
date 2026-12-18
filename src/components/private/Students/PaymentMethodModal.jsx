import React, { useState, useEffect, useRef } from "react";
import Paystack from "../../Paystack";
import BankTransferPayment from "./BankTransferPayment";
import { Icon } from "@iconify/react";
import { clearDashboardCache } from "../../../utils/dashboardCache.js";

const WHATSAPP_NUMBER = "2348029606405";

export default function PaymentMethodModal({ 
  isOpen, 
  onClose, 
  selectedDuration, 
  amount = 0, 
  email,
  reference: propReference,
  apiBaseUrl,
  authToken,
  metadata = {},
  bankEnrollments = [],
  studentId,
  onBankSettled,
  onPendingSubmitted,
  selectedMethod, 
  setSelectedMethod, 
  onContinue, 
  loading 
}) {
  const [pendingDetails, setPendingDetails] = useState(null);
  const [copiedRef, setCopiedRef] = useState("");
  const generatedRef = useRef(`TC-PAY-${Date.now()}`);

  useEffect(() => {
    if (isOpen) {
      generatedRef.current = `TC-PAY-${Date.now()}`;
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && !selectedMethod) {
      setSelectedMethod("Paystack");
    }
  }, [isOpen, selectedMethod, setSelectedMethod]);

  // Check if current bank enrollments are already submitted / awaiting confirmation
  useEffect(() => {
    if (isOpen && bankEnrollments.length > 0) {
      try {
        const store = JSON.parse(localStorage.getItem("studentBankTransfers") || "{}");
        const allAwaiting = bankEnrollments.every((e) => {
          const t = store[e.enrollmentId];
          return t && t.state === "awaiting_confirmation";
        });
        if (allAwaiting) {
          const seen = new Set();
          const uniqueEnrollments = bankEnrollments.filter((e) => {
            const k = String(e.enrollmentId);
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          });
          const refRows = uniqueEnrollments.map((e) => ({
            id: e.enrollmentId,
            courseName: e.courseName,
            transfer: store[e.enrollmentId],
          }));
          const totalAmt = uniqueEnrollments.reduce((sum, item) => sum + Number(item.amount || 0), 0);
          const waMsg = [
            `Hello Tutorial Center, I have paid NGN ${totalAmt.toLocaleString()} for ${refRows.length} course${
              refRows.length === 1 ? "" : "s"
            }.`,
            ...refRows.map(
              ({ courseName, transfer }) =>
                `- ${courseName}: NGN ${Number(transfer?.amount || 0).toLocaleString()} (Ref: ${
                  transfer?.reference || "Pending"
                })`
            ),
            "Attaching my payment screenshot below for confirmation.",
          ].join("\n");

          setPendingDetails({
            references: refRows,
            courses: bankEnrollments,
            totalAmount: totalAmt,
            whatsappMessage: waMsg,
          });
        }
      } catch {}
    } else if (!isOpen) {
      setPendingDetails(null);
      setCopiedRef("");
    }
  }, [isOpen, bankEnrollments]);

  if (!isOpen) return null;

  const reference = propReference || generatedRef.current;

  const handleCopyReference = (refText) => {
    if (!refText) return;
    try {
      navigator.clipboard?.writeText(refText);
      setCopiedRef(refText);
      setTimeout(() => setCopiedRef((curr) => (curr === refText ? "" : curr)), 1800);
    } catch {}
  };

  const handlePendingDone = () => {
    if (studentId) {
      clearDashboardCache(studentId);
    }
    if (onPendingSubmitted) {
      onPendingSubmitted(pendingDetails);
    }
    setPendingDetails(null);
    onClose();
  };

  const handleBankPendingCapture = (data) => {
    setPendingDetails(data);
    if (onPendingSubmitted) {
      onPendingSubmitted(data);
    }
    if (studentId) {
      clearDashboardCache(studentId);
    }
  };

  // ── CHANGED POPUP VIEW: PENDING AND WAITING FOR ADMIN APPROVAL ──
  if (pendingDetails) {
    const waText = pendingDetails.whatsappMessage || `Hello Tutorial Center, I have made a bank transfer payment for my courses. Attaching my receipt screenshot below.`;
    const waUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;

    return (
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handlePendingDone} />
        <div className="relative bg-white dark:bg-gray-900 text-black dark:text-white rounded-[40px] p-6 sm:p-8 md:p-10 w-full max-w-lg max-h-[92vh] overflow-y-auto custom-scrollbar shadow-2xl z-10 animate-in fade-in zoom-in-95 duration-200 border border-gray-100 dark:border-gray-800 text-center">
          <button 
            onClick={handlePendingDone} 
            className="absolute top-6 right-6 p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors font-bold text-gray-400"
            title="Close"
          >
            ✕
          </button>

          {/* Animated Status Icon */}
          <div className="w-16 h-16 rounded-3xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto mb-4">
            <Icon icon="lucide:clock" className="w-8 h-8 text-amber-500 animate-pulse" />
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-black uppercase tracking-wider mb-2">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
            Pending Admin Approval
          </div>

          <h2 className="text-xl sm:text-2xl font-black text-black dark:text-white uppercase tracking-tight">
            Transfer Submitted
          </h2>
          <p className="text-black dark:text-white opacity-70 text-xs mt-1.5 leading-relaxed max-w-sm mx-auto">
            Your transfer claim has been received by the system. An administrator is currently reviewing your payment. Your courses will activate automatically upon confirmation.
          </p>

          {/* Transfer Summary Card */}
          <div className="mt-6 bg-[#F8F9FA] dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl p-4 text-left space-y-3 shadow-xs">
            <div className="flex justify-between items-center pb-2 border-b border-gray-200/60 dark:border-gray-700">
              <span className="text-[10px] font-black uppercase tracking-wider text-black dark:text-white opacity-60">Total Amount</span>
              <span className="text-base font-black text-black dark:text-white">
                ₦{Number(pendingDetails.totalAmount || amount || 0).toLocaleString()}
              </span>
            </div>

            {/* References */}
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-black dark:text-white opacity-60 block mb-1.5">
                Payment References
              </span>
              <div className="space-y-1.5">
                {(pendingDetails.references || []).map((row, idx) => {
                  const refCode = row.transfer?.reference || row.reference || "TC-PENDING";
                  const isCopied = copiedRef === refCode;
                  return (
                    <div 
                      key={idx} 
                      className="flex items-center justify-between bg-white dark:bg-gray-700 px-3 py-2 rounded-xl border border-gray-200/70 dark:border-gray-600 text-xs shadow-xs"
                    >
                      <span className="font-semibold text-black dark:text-white truncate max-w-[180px]">
                        {row.courseName || `Course #${row.id}`}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-bold text-black dark:text-white">
                          {refCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyReference(refCode)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                            isCopied
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-gray-100 dark:bg-gray-800 text-black dark:text-white hover:bg-gray-200 dark:hover:bg-gray-600"
                          }`}
                        >
                          {isCopied ? "Copied!" : "Copy"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bank details recap */}
            <div className="pt-2 text-xs text-black dark:text-white opacity-80 border-t border-gray-200/60 dark:border-gray-700 flex justify-between items-center">
              <span>Zenith Bank • 1312411265</span>
              <span className="font-semibold text-amber-600 dark:text-amber-400">⏳ Awaiting Approval</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-6 space-y-3">
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-black text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-600/25"
            >
              <Icon icon="ic:baseline-whatsapp" className="w-5 h-5" />
              <span>Share Receipt on WhatsApp</span>
            </a>
            <p className="text-[11px] text-black dark:text-white opacity-60 leading-normal">
              Send your payment screenshot to our admin on WhatsApp for faster verification.
            </p>

            <button
              type="button"
              onClick={handlePendingDone}
              className="w-full py-3.5 px-6 rounded-2xl bg-[#09314F] hover:bg-[#0c4066] active:scale-95 text-white font-bold text-xs uppercase tracking-wider transition-all shadow-md shadow-[#09314F]/20"
            >
              Done • Return to Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── STANDARD PAYMENT METHOD SELECTION ──
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white dark:bg-gray-900 text-black dark:text-white rounded-[40px] p-6 sm:p-8 md:p-10 w-full max-w-lg max-h-[92vh] overflow-y-auto custom-scrollbar shadow-2xl z-10 animate-in fade-in zoom-in-95 duration-200 border border-gray-100 dark:border-gray-800">
        <button 
          onClick={onClose} 
          className="absolute top-6 right-6 p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors font-bold text-gray-400"
          title="Close"
        >
          ✕
        </button>
        <h2 className="text-2xl font-black text-black dark:text-white mb-1.5 text-center uppercase tracking-tight">Payment Method</h2>
        <p className="text-black dark:text-white opacity-60 text-xs font-bold text-center uppercase tracking-wider mb-6">Choose your preferred gateway</p>
        
        <div className="bg-[#F8F9FA] dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-3xl p-5 mb-6 flex justify-between items-center shadow-xs">
          <div className="flex flex-col">
             <span className="text-[10px] font-black text-black dark:text-white opacity-60 uppercase tracking-widest">Selected Plan</span>
             <span className="text-sm font-black text-black dark:text-white uppercase tracking-wide">{selectedDuration || "Termwise"}</span>
          </div>
          <div className="text-right">
             <span className="text-[10px] font-black text-black dark:text-white opacity-60 uppercase tracking-widest block">Amount</span>
             <span className="text-xl font-black text-black dark:text-white">₦{amount.toLocaleString()}</span>
          </div>
        </div>

        <div className="flex flex-col space-y-3 mb-6">
          {["Paystack", "Bank Transfer"].map((item) => {
            const isSelected = selectedMethod === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setSelectedMethod(item)}
                className={`w-full flex items-center justify-between px-5 py-4 rounded-2xl border-2 transition-all duration-200 ${
                  isSelected
                    ? "border-[#09314F] dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 shadow-xs"
                    : "border-gray-200 dark:border-gray-700 hover:border-[#09314F]/40 dark:hover:border-blue-500/40 bg-white dark:bg-gray-800 hover:bg-gray-50/60 dark:hover:bg-gray-700/60"
                }`}
              >
                <span className={`font-bold text-sm md:text-base ${
                  isSelected ? "text-black dark:text-white" : "text-black dark:text-white opacity-80"
                }`}>
                  {item === "Paystack" ? "Pay with Card / Paystack" : "Direct Bank Transfer"}
                </span>
                <span className={`font-bold text-lg ${
                  isSelected ? "text-black dark:text-white" : "text-gray-400"
                }`}>
                  {isSelected ? "✓" : "›"}
                </span>
              </button>
            );
          })}
        </div>

        {selectedMethod === "Paystack" ? (
          <Paystack
            amount={amount}
            email={email}
            reference={reference}
            apiBaseUrl={apiBaseUrl}
            authToken={authToken}
            metadata={metadata}
            onSuccess={onContinue}
            onClose={() => {}}
          />
        ) : selectedMethod === "Bank Transfer" ? (
          <BankTransferPayment
            enrollments={bankEnrollments}
            studentId={studentId}
            onAllSettled={onBankSettled}
            onPendingSubmitted={handleBankPendingCapture}
          />
        ) : (
          <button 
            onClick={onContinue} 
            disabled={loading || !selectedMethod} 
            className={`w-full py-5 rounded-[12px] font-bold text-lg text-white shadow-xl transition-all hover:-translate-y-0.5 active:scale-[0.98] ${
              selectedMethod
                ? "bg-gradient-to-r from-[#09314F] to-[#E83831] hover:shadow-[#E8383144]"
                : "bg-gray-300 cursor-not-allowed"
            }`}
          >
            {loading ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Processing...</span>
              </div>
            ) : `Continue = ₦${amount.toLocaleString()}`}
          </button>
        )}
      </div>
    </div>
  );
}
