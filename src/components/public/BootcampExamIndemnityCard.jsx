import React from "react";
import { Icon } from "@iconify/react";

const INDEMNITY_ITEMS = [
  {
    icon: "lucide:lock",
    title: "Exam Window Focus:",
    description:
      "Stay inside this CBT screen throughout the exam. Tab switching, leaving the window, and copying answers are actively monitored.",
  },
  {
    icon: "lucide:x-circle",
    title: "No AI Assistance:",
    description:
      "Do not use ChatGPT, Copilot, or any external AI solver during this Bootcamp exam.",
  },
  {
    icon: "lucide:search-slash",
    title: "No Search Tabs:",
    description:
      "Avoid looking up questions in other browser tabs, textbooks, or external websites while the clock is running.",
  },
  {
    icon: "lucide:swatch-book",
    title: "Treat This Like Reality:",
    description:
      "In the real exam hall there is no outside help. Test your genuine readiness under fair conditions and build real speed.",
  },
];

export default function BootcampExamIndemnityCard({
  mode = "inline",
  accepted = false,
  onToggleAccepted,
  isOpen = false,
  onClose,
  onAgreeAndStart,
  startingTest = false,
}) {
  if (mode === "modal") {
    if (!isOpen) return null;

    return (
      <div
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bootcamp-indemnity-modal-title"
      >
        <div className="bg-white dark:bg-[#09314F] border border-gray-200 dark:border-white/15 rounded-[28px] p-6 sm:p-7 max-w-lg w-full shadow-2xl space-y-5 max-h-[90vh] flex flex-col">
          <div className="text-center shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-950/50 border border-red-200 dark:border-red-500/30 flex items-center justify-center mx-auto mb-3">
              <Icon icon="lucide:shield-alert" className="w-6 h-6 text-red-500" />
            </div>
            <h3
              id="bootcamp-indemnity-modal-title"
              className="text-lg font-black uppercase tracking-widest text-[#09314F] dark:text-white"
            >
              Exam Integrity &amp; Indemnity Notice
            </h3>
            <div className="h-[2px] w-20 bg-gradient-to-r from-transparent via-[#BB9E7F] to-transparent mx-auto mt-2" />
          </div>

          <div className="overflow-y-auto pr-1 space-y-3 text-xs sm:text-sm text-gray-600 dark:text-gray-300">
            <p className="font-medium">
              Before you begin your Bootcamp CBT attempt, please read and agree to the exam integrity conditions:
            </p>
            <div className="bg-slate-50 dark:bg-black/25 border border-gray-200/80 dark:border-white/10 rounded-2xl p-4 space-y-3.5">
              {INDEMNITY_ITEMS.map((item) => (
                <div key={item.title} className="flex gap-3">
                  <Icon
                    icon={item.icon}
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      item.icon === "lucide:swatch-book" ? "text-[#BB9E7F]" : "text-red-500"
                    }`}
                  />
                  <p className="leading-relaxed">
                    <span className="font-bold text-[#09314F] dark:text-white">{item.title} </span>
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="shrink-0 pt-3 border-t border-gray-100 dark:border-white/10 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-white/20 text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300 hover:bg-slate-50 dark:hover:bg-white/10 transition"
            >
              Go Back
            </button>
            <button
              type="button"
              disabled={startingTest}
              onClick={onAgreeAndStart}
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-[#09314F] to-[#E83831] hover:opacity-95 text-white text-xs font-black uppercase tracking-wider shadow-md disabled:opacity-60 transition"
            >
              {startingTest ? "Starting..." : "I Agree & Start"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-labelledby="bootcamp-indemnity-heading"
      className="bg-white dark:bg-[#09314F] border border-gray-200/80 dark:border-white/15 rounded-[28px] p-6 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-400/30 flex items-center justify-center shrink-0">
            <Icon icon="lucide:shield-alert" className="w-5 h-5 text-red-500" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-red-600 dark:text-red-300 block">
              Mandatory Agreement
            </span>
            <h3
              id="bootcamp-indemnity-heading"
              className="text-sm sm:text-base font-black uppercase tracking-wider text-[#09314F] dark:text-white"
            >
              Exam Indemnity &amp; Integrity Notice
            </h3>
          </div>
        </div>

        <span
          className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${
            accepted
              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-400/40"
              : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-400/40"
          }`}
        >
          {accepted ? "Indemnity Accepted" : "Confirmation Required"}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {INDEMNITY_ITEMS.map((item) => (
          <div
            key={item.title}
            className="flex gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-black/25 border border-gray-200/70 dark:border-white/10"
          >
            <Icon
              icon={item.icon}
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                item.icon === "lucide:swatch-book" ? "text-[#BB9E7F]" : "text-red-500"
              }`}
            />
            <p className="text-xs leading-relaxed text-gray-600 dark:text-gray-300">
              <span className="font-bold text-[#09314F] dark:text-white">{item.title} </span>
              {item.description}
            </p>
          </div>
        ))}
      </div>

      {typeof onToggleAccepted === "function" && (
        <label className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#09314F]/5 dark:bg-white/5 border border-[#09314F]/15 dark:border-white/15 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => onToggleAccepted(e.target.checked)}
            className="mt-0.5 w-4 h-4 rounded border-gray-300 text-[#09314F] focus:ring-[#09314F]"
          />
          <span className="text-xs font-bold text-[#09314F] dark:text-white leading-relaxed">
            I have read the Exam Indemnity &amp; Integrity Notice and promise to take this Bootcamp CBT honestly without external assistance or extra tabs.
          </span>
        </label>
      )}
    </section>
  );
}
