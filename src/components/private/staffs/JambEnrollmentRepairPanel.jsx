import React, { useEffect, useRef, useState } from "react";
import axios from "axios";

export default function JambEnrollmentRepairPanel({ apiBase, token, studentId, enrollmentId, onApplied }) {
  const base = `${apiBase}/api/admin/students/${encodeURIComponent(studentId)}/enrollments/${encodeURIComponent(enrollmentId)}/jamb-repair`;
  const [preview, setPreview] = useState(null);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [manualEligible, setManualEligible] = useState(false);
  const [manualLoading, setManualLoading] = useState(false);
  const [manualPreview, setManualPreview] = useState(null);
  const [manualSelectedIds, setManualSelectedIds] = useState([]);
  const [manualReason, setManualReason] = useState("");
  const [manualApplying, setManualApplying] = useState(false);
  const running = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setPreview(null);
    setManualEligible(false);
    setManualPreview(null);
    setManualSelectedIds([]);
    setManualReason("");
    setError("");
    axios.get(`${base}/preview`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(({ data }) => { if (!controller.signal.aborted) setPreview(data); })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setManualEligible(Boolean(err?.response?.data?.manual_resolution_eligible));
          setError(err?.response?.data?.message || "Could not load this enrollment’s payment.");
        }
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [base, token, version]);

  const loadManualPreview = async () => {
    if (manualLoading || running.current) return;
    setManualLoading(true);
    setError("");
    try {
      const { data } = await axios.get(`${base}/manual-preview`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setManualPreview(data);
      setManualSelectedIds([]);
      setManualReason("");
    } catch (err) {
      setError(err?.response?.data?.message || "Manual resolution is unavailable for this enrollment.");
    } finally {
      setManualLoading(false);
    }
  };

  const toggleManualSubject = (id) => {
    const numId = Number(id);
    setManualSelectedIds((prev) => {
      if (prev.includes(numId)) return prev.filter((item) => item !== numId);
      if (prev.length >= 4) return prev;
      return [...prev, numId];
    });
  };

  const applyManual = async () => {
    if (!manualPreview?.manual_token || running.current) return;
    if (manualSelectedIds.length < 1 || manualSelectedIds.length > 4) {
      setError("Select 1 to 4 JAMB subjects.");
      return;
    }
    if (manualReason.trim().length < 5) {
      setError("Provide a short reason (at least 5 characters) for this manual resolution.");
      return;
    }
    running.current = true;
    setManualApplying(true);
    setError("");
    let result;
    try {
      const { data } = await axios.post(`${base}/manual-apply`, {
        manual_token: manualPreview.manual_token,
        subject_ids: manualSelectedIds,
        reason: manualReason.trim(),
        confirm: true,
      }, { headers: { Authorization: `Bearer ${token}` } });
      result = data;
    } catch (err) {
      const status = err?.response?.status;
      setManualPreview(null);
      setError(status === 409 || status === 422 || status === 403
        ? err.response.data?.message || "Manual resolution was rejected. Reload and try again."
        : "Could not confirm manual resolution. Reload the enrollment before retrying.");
    } finally {
      running.current = false;
      setManualApplying(false);
    }
    if (result) onApplied(result);
  };

  const apply = async () => {
    if (!preview?.preview_token || running.current) return;
    running.current = true;
    setApplying(true);
    setError("");
    let result;
    try {
      const { data } = await axios.post(`${base}/apply`, {
        preview_token: preview.preview_token, confirm: true,
      }, { headers: { Authorization: `Bearer ${token}` } });
      result = data;
    } catch (err) {
      // Never retry a write with an uncertain outcome. Load the current state first.
      const status = err?.response?.status;
      setPreview(null);
      setError(status === 409 || status === 422 || status === 403
        ? err.response.data?.message || "The correction was not accepted. Reload before retrying."
        : "Could not confirm the outcome. Reload the enrollment before retrying.");
    } finally {
      running.current = false;
      setApplying(false);
    }
    if (result) onApplied(result);
  };

  const button = "rounded-lg bg-[#123451] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
  return (
    <section aria-label="Match JAMB subjects to payment" className="space-y-3 rounded-xl border border-slate-300 p-4 text-sm text-slate-900 dark:border-slate-600 dark:text-slate-100">
      {loading && <p role="status">Checking the linked registration payment…</p>}
      {error && <p role="alert" className="font-medium text-red-700 dark:text-red-300">{error}</p>}
      {!loading && !preview && !manualPreview && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => setVersion((value) => value + 1)}>Reload preview</button>
          {manualEligible && (
            <button
              type="button"
              className="rounded-lg border border-amber-500 bg-amber-500/15 px-4 py-2 text-sm font-semibold text-amber-900 dark:text-amber-200 disabled:opacity-50"
              onClick={loadManualPreview}
              disabled={manualLoading}
            >
              {manualLoading ? "Loading subjects…" : "Confirm subjects manually"}
            </button>
          )}
        </div>
      )}
      {manualPreview && (
        <div className="space-y-3">
          <p className="font-semibold">
            Manual JAMB subject confirmation ({manualSelectedIds.length} of 4 selected)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 p-2">
            {(manualPreview.available_subjects || []).map((subj) => {
              const checked = manualSelectedIds.includes(Number(subj.id));
              const limitReached = manualSelectedIds.length >= 4 && !checked;
              return (
                <label
                  key={subj.id}
                  className={`flex items-center gap-2 rounded px-2 py-1 text-xs ${limitReached ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={limitReached || manualApplying}
                    onChange={() => toggleManualSubject(subj.id)}
                  />
                  <span>{subj.name}</span>
                </label>
              );
            })}
          </div>
          <input
            type="text"
            value={manualReason}
            onChange={(e) => setManualReason(e.target.value)}
            placeholder="Audit reason (e.g. Student confirmed 4 JAMB subjects via support)"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={button}
              onClick={applyManual}
              disabled={manualApplying || manualSelectedIds.length < 1 || manualReason.trim().length < 5}
            >
              {manualApplying ? "Confirming subjects…" : "Confirm selected JAMB subjects"}
            </button>
            <button
              type="button"
              className="rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-2 text-xs font-semibold"
              onClick={() => setManualPreview(null)}
              disabled={manualApplying}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {preview && (
        <>
          <p>Enrollment code: <strong>{preview.enrollment_code || "Not available"}</strong></p>
          <p>
            Registration payment reference: <strong>{preview.payment.reference || `Payment #${preview.payment.id}`}</strong>
            {preview.payment?.gateway && (
              <span className="ml-2 text-xs opacity-75">
                ({preview.payment.gateway === "paystack" ? "Paystack" : "Bank Transfer"})
              </span>
            )}
          </p>
          <p><strong>Keep {preview.keep.length}:</strong> {preview.keep.map((row) => row.name).join(", ")}</p>
          <details>
            <summary className="cursor-pointer font-semibold">Remove {preview.remove.length} extra subjects</summary>
            <p className="mt-1">{preview.remove.map((row) => row.name).join(", ")}</p>
          </details>
          <p>This corrects only this JAMB enrollment. The payment and exam history stay as they are.</p>
          <button type="button" className={button} onClick={apply} disabled={applying}>
            {applying ? "Applying correction…" : "Apply payment subjects"}
          </button>
        </>
      )}
    </section>
  );
}
