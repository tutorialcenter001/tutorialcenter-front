import React, { useEffect, useState } from "react";
import axios from "axios";
import { formatDurationClock } from "../../../utils/bootcampUtils.js";

const timeLabel = (seconds) => {
  if (!Number.isFinite(seconds)) return "Not available";
  const hours = Math.floor(seconds / 3600);
  return hours ? hours + "h " + formatDurationClock(seconds % 3600) : formatDurationClock(seconds);
};

const metricsFor = (row) => [
  ["Tests", row.completed_tests],
  ["Correct", row.correct],
  ["Wrong", row.wrong],
  ["Skipped", row.skipped],
  ["Total questions", row.total_questions],
  ["Total time", timeLabel(row.time_taken_seconds)],
];

function Metrics({ result }) {
  return (
    <dl className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
      {metricsFor(result).map(([label, value]) => (
        <div key={label} className="rounded-lg bg-gray-50 dark:bg-gray-800 p-2.5">
          <dt className="text-[11px] font-semibold text-gray-600 dark:text-gray-300">{label}</dt>
          <dd className="mt-0.5 text-sm font-black tabular-nums text-gray-900 dark:text-white">
            {value ?? <span aria-label="Not available">—</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default function ParticipantSubjectPerformance({ participant, apiBaseUrl, authHeaders }) {
  const [retry, setRetry] = useState(0);
  const [load, setLoad] = useState({ state: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    setLoad({ state: "loading" });
    axios.get(apiBaseUrl + "/api/admin/bootcamp/participants/" + participant.id + "/subject-performance", {
      headers: authHeaders,
      signal: controller.signal,
    }).then((res) => {
      if (controller.signal.aborted) return;
      const report = res.data?.data;
      if (!Array.isArray(report?.subjects) || !report?.totals) {
        setLoad({ state: "error" });
        return;
      }
      setLoad({ state: "ready", report });
    }).catch(() => {
      if (!controller.signal.aborted) setLoad({ state: "error" });
    });
    return () => controller.abort();
  }, [apiBaseUrl, authHeaders, participant.id, retry]);

  const { report } = load;
  return (
    <section
      id={"bootcamp-subject-performance-" + participant.id}
      aria-label={"Subject performance for " + participant.full_name}
      className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/40 p-3 sm:p-5"
    >
      <h3 className="text-base font-black text-[#09314F] dark:text-white">Subject performance</h3>
      {load.state === "loading" && <p className="mt-2 text-gray-600 dark:text-gray-300" role="status">Loading subject results…</p>}
      {load.state === "error" && (
        <div className="mt-2">
          <p role="alert" className="text-rose-700 dark:text-rose-300">Couldn’t load subject results.</p>
          <button type="button" onClick={() => setRetry((n) => n + 1)} className="mt-2 rounded-lg border px-3 py-1.5 font-bold">
            Retry
          </button>
        </div>
      )}
      {report && (report.subjects.length === 0 ? (
        <p className="mt-2 text-gray-600 dark:text-gray-300">No completed Bootcamp tests for this student yet.</p>
      ) : (
        <>
          <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">
            Completed Bootcamp tests only. Exam score is correct answers divided by all questions, including skipped ones.
          </p>
          <div className="mt-3 rounded-xl bg-white dark:bg-gray-900 p-3" aria-label="Totals across all subjects">
            <h4 className="font-black text-gray-900 dark:text-white">Across all subjects</h4>
            <Metrics result={report.totals} />
          </div>
          <div className="mt-3 space-y-2">
            {report.subjects.map((subject) => (
              <article aria-label={subject.subject} key={subject.key} className="rounded-xl bg-white dark:bg-gray-900 p-3">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h4 className="font-black text-gray-900 dark:text-white">{subject.subject}</h4>
                  <span className="text-xs font-bold text-[#09314F] dark:text-[#BB9E7F]">
                    {subject.exam_score_percent == null ? "Exam score unavailable" : subject.exam_score_percent + "% exam score"}
                  </span>
                  {subject.highest_score && (
                    <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">Highest exam score</span>
                  )}
                </div>
                <Metrics result={subject} />
              </article>
            ))}
          </div>
          {report.totals.attempts_missing_breakdown > 0 && (
            <p className="mt-3 text-xs text-gray-600 dark:text-gray-300">
              A dash means some saved answers are unavailable. It does not mean zero.
            </p>
          )}
        </>
      ))}
    </section>
  );
}
