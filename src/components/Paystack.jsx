import { useEffect, useRef, useState } from "react";
import { initiatePaystackTransaction } from "../utils/paystackInit";

const Paystack = ({
  amount,
  email,
  reference,
  metadata = {},
  onSuccess,
  onClose,
  apiBaseUrl,
  authToken,
  onBeforeOpen,
  skipServerInit = false,
}) => {
  const [paystackReady, setPaystackReady] = useState(false);
  const [initiating, setInitiating] = useState(false);
  const [initError, setInitError] = useState("");
  const openingRef = useRef(false);

  const isLocalHost = 
    typeof window !== "undefined" && 
    (window.location.hostname === "localhost" || 
     window.location.hostname === "127.0.0.1" || 
     window.location.hostname.endsWith(".test") ||
     process.env.NODE_ENV === "development");

  const paystackPublicKey =
    process.env.REACT_APP_PAYSTACK_PUBLIC_KEY ||
    "pk_test_d810e0935d60a336bea860384aabbc753cdd78ff";

  if (!isLocalHost && !process.env.REACT_APP_PAYSTACK_PUBLIC_KEY) {
    console.warn(
      "[Paystack] REACT_APP_PAYSTACK_PUBLIC_KEY is not defined in production environment. Defaulting to sandbox test key."
    );
  }

  useEffect(() => {
    if (window.PaystackPop) {
      setPaystackReady(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://js.paystack.co/v1/inline.js";
    script.async = true;

    script.onload = () => {
      setPaystackReady(true);
    };

    document.body.appendChild(script);
  }, []);

  const pay = async () => {
    if (openingRef.current) return;
    if (!window.PaystackPop) {
      alert("Payment gateway still loading. Please try again.");
      return;
    }

    openingRef.current = true;
    setInitError("");
    let effectiveRef = reference;
    let effectiveMetadata = metadata;

    try {
      const hasStudentTarget =
        Boolean(metadata?.student_id) ||
        (Array.isArray(metadata?.students) && metadata.students.length > 0);

      if (onBeforeOpen) {
        setInitiating(true);
        const prepared = await onBeforeOpen({ reference: effectiveRef, metadata: effectiveMetadata });
        if (prepared?.reference) effectiveRef = prepared.reference;
        if (prepared?.metadata) effectiveMetadata = prepared.metadata;
      } else if (!skipServerInit && hasStudentTarget) {
        setInitiating(true);
        const initRes = await initiatePaystackTransaction({
          apiBaseUrl,
          token: authToken,
          payload: {
            ...effectiveMetadata,
            reference: effectiveRef,
          },
        });
        if (initRes?.reference) {
          effectiveRef = initRes.reference;
        }
      }
    } catch (err) {
      setInitError(err?.message || "Unable to prepare payment session. Please retry.");
      openingRef.current = false;
      setInitiating(false);
      return;
    } finally {
      setInitiating(false);
    }

    try {
      const handler = window.PaystackPop.setup({
        key: paystackPublicKey,
        email: email,
        amount: Math.round(Number(amount) * 100),
        currency: "NGN",
        ref: effectiveRef,
        metadata: effectiveMetadata,

        callback: (response) => {
          openingRef.current = false;
          if (onSuccess) {
            onSuccess({
              ...(response || {}),
              reference: response?.reference || effectiveRef,
            });
          }
        },

        onClose: () => {
          openingRef.current = false;
          if (onClose) onClose();
        },
      });

      handler.openIframe();
    } catch (setupErr) {
      openingRef.current = false;
      setInitError(setupErr?.message || "Failed to open Paystack checkout.");
    }
  };

  return (
    <div className="w-full space-y-2">
      {initError && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
        >
          {initError}
        </p>
      )}
      <button
        type="button"
        onClick={pay}
        disabled={!paystackReady || initiating}
        className="w-full py-5 rounded-xl bg-[#0F2843] text-white font-black text-lg shadow-xl hover:shadow-[#0F284344] transition-all hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-50 disabled:shadow-none disabled:translate-y-0"
      >
        {!paystackReady
          ? "Loading Gateway..."
          : initiating
            ? "Preparing Payment..."
            : "Pay with Paystack"}
      </button>
    </div>
  );
};

export default Paystack;
