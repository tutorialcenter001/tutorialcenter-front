import { Link } from "react-router-dom";
import {
  ArrowRightIcon,
  BookOpenIcon,
  ClipboardDocumentCheckIcon,
  CreditCardIcon,
  QuestionMarkCircleIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";
import StaffDashboardLayout from "../../../components/private/staffs/DashboardLayout.jsx";

const HELP_MODULES = [
  {
    id: "student-management",
    title: "Student Management System",
    category: "Operations & Enrollment",
    description:
      "Complete button-by-button manual covering the Student Directory, Profile Modal, Recover / Create / Extend subpages, subject changes, JAMB repairs, and error troubleshooting.",
    to: "/staffs/help/student-management",
    ctaLabel: "Open Student Management Guide",
    icon: UserGroupIcon,
    badge: "Live",
    highlights: [
      "Every button across Manage Students, Profile Modal, Recover, Extend / Renew & Create",
      "Subject Add / Swap / Remove, JAMB repair & manual resolution rules",
      "Exact step-by-step recovery guide for common errors",
    ],
  },
  {
    id: "payments",
    title: "Admin Payment Help",
    category: "Finance & Reconciliation",
    description:
      "Operational guidelines and visual walkthroughs for reviewing direct bank transfers, multi-course guardian credits, and transfer approval checklists.",
    to: "/staffs/help/payments",
    ctaLabel: "Open Payment Guide",
    icon: CreditCardIcon,
    badge: "Live",
    highlights: [
      "3-step flow from transfer reference to confirmed bank approval",
      "Status definitions (Initiated, Awaiting confirmation, Approved, Rejected)",
      "Multi-course verification examples & reconciliation rules",
    ],
  },
];

const UPCOMING_MODULES = [
  {
    id: "courses-lessons",
    title: "Courses & Curriculum",
    description: "Subject mapping, modules, lessons, and exam track setup.",
    icon: BookOpenIcon,
  },
  {
    id: "exams-assessments",
    title: "Exams & Past Questions",
    description: "Question bank uploads, equation formatting, and CBT publishing.",
    icon: ClipboardDocumentCheckIcon,
  },
];

export default function AdminHelp() {
  return (
    <StaffDashboardLayout pagetitle="Admin Help">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#BB9E7F]">
                <QuestionMarkCircleIcon className="w-4 h-4" />
                <span>Tutorial Center · Admin Help Hub</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#09314F] dark:text-white">
                Admin Operations Help Center
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-300 max-w-2xl">
                Choose a department guide below to inspect every subpage, button function, workflow rule, and error resolution step.
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="available-guides-heading"
          className="space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2
              id="available-guides-heading"
              className="text-sm font-black uppercase tracking-wider text-gray-500 dark:text-gray-400"
            >
              Available Admin Guides
            </h2>
            <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
              {HELP_MODULES.length} active guides
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {HELP_MODULES.map((mod) => {
              const IconComponent = mod.icon;
              return (
                <article
                  key={mod.id}
                  className="flex flex-col justify-between rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm hover:shadow-md transition"
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="inline-flex items-center justify-center rounded-xl bg-[#09314F]/10 dark:bg-[#BB9E7F]/15 p-3 text-[#09314F] dark:text-[#BB9E7F]">
                        <IconComponent className="w-6 h-6" />
                      </div>
                      <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        {mod.badge}
                      </span>
                    </div>

                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#BB9E7F]">
                        {mod.category}
                      </p>
                      <h3 className="mt-1 text-xl font-bold text-[#09314F] dark:text-white">
                        {mod.title}
                      </h3>
                      <p className="mt-2 text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                        {mod.description}
                      </p>
                    </div>

                    <ul className="space-y-1.5 text-xs text-gray-600 dark:text-gray-300 border-t border-gray-100 dark:border-gray-800 pt-3">
                      {mod.highlights.map((item) => (
                        <li key={item} className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#BB9E7F] shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 pt-3 border-t border-gray-100 dark:border-gray-800">
                    <Link
                      to={mod.to}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#09314F] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0c3f66] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09314F]"
                    >
                      <span>{mod.ctaLabel}</span>
                      <ArrowRightIcon className="w-4 h-4" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section
          aria-labelledby="upcoming-guides-heading"
          className="rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 p-6 space-y-4"
        >
          <div>
            <h2
              id="upcoming-guides-heading"
              className="text-sm font-black uppercase tracking-wider text-gray-500 dark:text-gray-400"
            >
              Planned Documentation (Coming Soon)
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Additional operational manuals will unlock here as they are published.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {UPCOMING_MODULES.map((item) => {
              const IconComponent = item.icon;
              return (
                <div
                  key={item.id}
                  aria-disabled="true"
                  className="flex items-start gap-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-white/70 dark:bg-gray-800/40 p-4 opacity-70 cursor-not-allowed select-none"
                >
                  <IconComponent className="w-5 h-5 text-gray-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-gray-700 dark:text-gray-300">
                        {item.title}
                      </span>
                      <span className="rounded bg-gray-200 dark:bg-gray-700 px-1.5 py-0.5 text-[10px] font-bold uppercase text-gray-500 dark:text-gray-400">
                        Soon
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </StaffDashboardLayout>
  );
}
