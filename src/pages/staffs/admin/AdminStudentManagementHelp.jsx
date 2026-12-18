import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ExclamationTriangleIcon,
  MagnifyingGlassIcon,
  QuestionMarkCircleIcon,
  UserGroupIcon,
  UserPlusIcon,
} from "@heroicons/react/24/outline";
import StaffDashboardLayout from "../../../components/private/staffs/DashboardLayout.jsx";
import {
  ARCHITECTURE_FLOW,
  CREATE_RECOVER_EXTEND_GROUPS,
  DIRECTORY_BUTTONS,
  ERROR_PLAYBOOK,
  PROFILE_MODAL_GROUPS,
  SUBPAGES_OVERVIEW,
} from "./help/studentManagementHelpData.js";

const FILTER_TABS = [
  { id: "all", label: "All Sections" },
  { id: "subpages", label: "Subpages Overview" },
  { id: "directory", label: "Student Directory" },
  { id: "profile", label: "Profile Modal" },
  { id: "hub", label: "Create / Extend / Recover" },
  { id: "errors", label: "Error Playbook" },
];

function matchesQuery(query, ...parts) {
  if (!query) return true;
  const normalized = query.toLowerCase();
  return parts.some((part) => String(part || "").toLowerCase().includes(normalized));
}

function ButtonCard({ button, role, whatItDoes, caution }) {
  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800/80 p-4 space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h4 className="font-bold text-sm text-[#09314F] dark:text-white">
          {button}
        </h4>
        {role && (
          <span className="rounded-full bg-[#09314F]/10 dark:bg-[#BB9E7F]/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#09314F] dark:text-[#BB9E7F]">
            {role}
          </span>
        )}
      </div>
      <p className="text-sm text-gray-700 dark:text-gray-200 leading-relaxed">
        {whatItDoes}
      </p>
      {caution && (
        <p className="rounded-lg bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs font-medium text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
          <strong>Important:</strong> {caution}
        </p>
      )}
    </div>
  );
}

export default function AdminStudentManagementHelp() {
  const [activeFilter, setActiveFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const query = searchQuery.trim();

  const filteredDirectoryButtons = useMemo(
    () =>
      DIRECTORY_BUTTONS.filter((item) =>
        matchesQuery(query, item.button, item.role, item.whatItDoes, item.caution)
      ),
    [query]
  );

  const filteredProfileGroups = useMemo(
    () =>
      PROFILE_MODAL_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) =>
          matchesQuery(query, group.group, item.button, item.role, item.whatItDoes, item.caution)
        ),
      })).filter((group) => group.items.length > 0),
    [query]
  );

  const filteredHubGroups = useMemo(
    () =>
      CREATE_RECOVER_EXTEND_GROUPS.map((group) => ({
        ...group,
        items: group.items.filter((item) =>
          matchesQuery(query, group.group, item.button, item.role, item.whatItDoes, item.caution)
        ),
      })).filter((group) => group.items.length > 0),
    [query]
  );

  const filteredErrors = useMemo(
    () =>
      ERROR_PLAYBOOK.filter((item) =>
        matchesQuery(query, item.category, item.error, item.why, item.whatNext)
      ),
    [query]
  );

  const showSection = (id) => activeFilter === "all" || activeFilter === id;

  return (
    <StaffDashboardLayout
      pagetitle="Student Management System"
      backPath="/staffs/help"
      backLabel="Admin Help"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Header Hero */}
        <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#BB9E7F]">
                <QuestionMarkCircleIcon className="w-4 h-4" />
                <span>Tutorial Center · Admin Help</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#09314F] dark:text-white">
                Student Management System
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-300 max-w-2xl">
                Complete guide to every subpage, button function, modal action, and error resolution workflow across Student Directory, Profile View, Recover, Extend / Renew, and Student Creation.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 shrink-0">
              <Link
                to="/staffs/manage-students"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#09314F] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0c3f66] transition"
              >
                <UserGroupIcon className="w-4 h-4" />
                <span>Open Manage Students</span>
              </Link>
              <Link
                to="/staffs/create-student"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#09314F]/20 dark:border-gray-600 bg-gray-50 dark:bg-gray-800 px-4 py-2.5 text-sm font-semibold text-[#09314F] dark:text-white hover:bg-gray-100 dark:hover:bg-gray-700 transition"
              >
                <UserPlusIcon className="w-4 h-4" />
                <span>Open Create / Recover</span>
              </Link>
            </div>
          </div>

          {/* Workflow diagram */}
          <figure
            className="mt-5 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 p-4"
            data-guide-flow="true"
          >
            <figcaption className="mb-2.5 text-xs font-black uppercase tracking-wider text-[#09314F] dark:text-white">
              How the Student Management subpages connect
            </figcaption>
            <ol className="grid gap-3 md:grid-cols-3" aria-label="Student management system subpage flow">
              {ARCHITECTURE_FLOW.map(({ step, summary, cardClass }) => (
                <li key={step} className={cardClass}>
                  <span className="block text-xs font-black uppercase tracking-wide mb-1">
                    {step}
                  </span>
                  <span className="text-xs leading-relaxed block">{summary}</span>
                </li>
              ))}
            </ol>
          </figure>
        </section>

        {/* Interactive Search & Filter Controls */}
        <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 sm:p-5 shadow-sm space-y-3">
          <div className="relative">
            <MagnifyingGlassIcon className="w-5 h-5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any button, modal, keyword, or error message (e.g. Swap, FREE-GRANT, 409, Eye, Suspend)..."
              aria-label="Search student management guide"
              className="w-full rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 py-2.5 pl-11 pr-4 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#BB9E7F]"
            />
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter help sections">
            {FILTER_TABS.map((tab) => {
              const selected = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                    selected
                      ? "bg-[#09314F] text-white shadow-sm"
                      : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 1: What Each Subpage Does */}
        {showSection("subpages") && (
          <section
            aria-labelledby="subpages-overview-heading"
            className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm space-y-4"
          >
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Subpage Map
              </p>
              <h2
                id="subpages-overview-heading"
                className="text-xl font-bold text-[#09314F] dark:text-white"
              >
                What Each Subpage Does
              </h2>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {SUBPAGES_OVERVIEW.filter((sp) =>
                matchesQuery(query, sp.title, sp.route, sp.purpose, sp.access)
              ).map((sp) => (
                <div
                  key={sp.id}
                  className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-800/50 p-4 space-y-2"
                >
                  <h3 className="font-bold text-base text-[#09314F] dark:text-white">
                    {sp.title}
                  </h3>
                  <p className="text-[11px] font-mono font-bold text-[#BB9E7F] break-all">
                    {sp.route}
                  </p>
                  <p className="text-xs text-gray-700 dark:text-gray-200 leading-relaxed">
                    {sp.purpose}
                  </p>
                  <p className="text-[11px] text-gray-500 dark:text-gray-400 border-t border-gray-200 dark:border-gray-700 pt-2">
                    <strong>Access:</strong> {sp.access}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Section 2: Student Directory Buttons */}
        {showSection("directory") && (
          <section
            aria-labelledby="directory-buttons-heading"
            className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm"
          >
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Subpage 1 · /staffs/manage-students
              </p>
              <h2
                id="directory-buttons-heading"
                className="text-xl font-bold text-[#09314F] dark:text-white"
              >
                Student Directory Controls &amp; Buttons
              </h2>
            </div>

            <details
              open
              className="mt-4 rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900/40"
            >
              <summary className="cursor-pointer rounded-2xl px-4 py-3 text-sm font-bold text-[#09314F] dark:text-white">
                How every button in the Student Directory works ({filteredDirectoryButtons.length})
              </summary>
              <div className="space-y-3 border-t border-gray-200 dark:border-gray-700 px-4 py-4">
                {filteredDirectoryButtons.length > 0 ? (
                  filteredDirectoryButtons.map((item) => (
                    <ButtonCard key={item.button} {...item} />
                  ))
                ) : (
                  <p className="text-sm text-gray-500">No matching directory buttons.</p>
                )}
              </div>
            </details>
          </section>
        )}

        {/* Section 3: Student Profile Modal Buttons */}
        {showSection("profile") && (
          <section
            aria-labelledby="profile-modal-heading"
            className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm space-y-4"
          >
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Subpage 2 · Eye Icon Modal
              </p>
              <h2
                id="profile-modal-heading"
                className="text-xl font-bold text-[#09314F] dark:text-white"
              >
                Student Profile Modal Controls &amp; Sub-Modals
              </h2>
            </div>

            {filteredProfileGroups.length > 0 ? (
              filteredProfileGroups.map((group, idx) => (
                <details
                  key={group.group}
                  open={Boolean(query) || idx === 0}
                  className="rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900/40"
                >
                  <summary className="cursor-pointer rounded-2xl px-4 py-3 text-sm font-bold text-[#09314F] dark:text-white">
                    {group.group} ({group.items.length})
                  </summary>
                  <div className="space-y-3 border-t border-gray-200 dark:border-gray-700 px-4 py-4">
                    {group.items.map((item) => (
                      <ButtonCard key={item.button} {...item} />
                    ))}
                  </div>
                </details>
              ))
            ) : (
              <p className="text-sm text-gray-500">No matching profile modal buttons.</p>
            )}
          </section>
        )}

        {/* Section 4: Create, Extend & Recover Subpage Buttons */}
        {showSection("hub") && (
          <section
            aria-labelledby="hub-modes-heading"
            className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm space-y-4"
          >
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Subpage 3 · /staffs/create-student
              </p>
              <h2
                id="hub-modes-heading"
                className="text-xl font-bold text-[#09314F] dark:text-white"
              >
                Create, Extend / Renew &amp; Recover Mode Buttons
              </h2>
            </div>

            {filteredHubGroups.length > 0 ? (
              filteredHubGroups.map((group, idx) => (
                <details
                  key={group.group}
                  open={Boolean(query) || idx === 0}
                  className="rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900/40"
                >
                  <summary className="cursor-pointer rounded-2xl px-4 py-3 text-sm font-bold text-[#09314F] dark:text-white">
                    {group.group} ({group.items.length})
                  </summary>
                  <div className="space-y-3 border-t border-gray-200 dark:border-gray-700 px-4 py-4">
                    {group.items.map((item) => (
                      <ButtonCard key={item.button} {...item} />
                    ))}
                  </div>
                </details>
              ))
            ) : (
              <p className="text-sm text-gray-500">No matching Create / Extend / Recover buttons.</p>
            )}
          </section>
        )}

        {/* Section 5: Error Troubleshooting Playbook */}
        {showSection("errors") && (
          <section
            aria-labelledby="error-playbook-heading"
            className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 p-2.5 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                <ExclamationTriangleIcon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Troubleshooting &amp; Recovery
                </p>
                <h2
                  id="error-playbook-heading"
                  className="text-xl font-bold text-[#09314F] dark:text-white"
                >
                  If an Error Is Encountered: What Next To Do
                </h2>
              </div>
            </div>

            {filteredErrors.length > 0 ? (
              <div className="space-y-3">
                {filteredErrors.map((entry) => (
                  <article
                    key={entry.id}
                    className="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/60 p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-bold text-sm text-rose-700 dark:text-rose-300">
                        {entry.error}
                      </h3>
                      <span className="rounded-full bg-gray-200 dark:bg-gray-700 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-gray-700 dark:text-gray-200">
                        {entry.category}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-300">
                      <strong className="text-gray-900 dark:text-white">Why it happened:</strong>{" "}
                      {entry.why}
                    </p>
                    <p className="rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 text-xs text-emerald-950 dark:text-emerald-100 leading-relaxed">
                      <strong>What next to do:</strong> {entry.whatNext}
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-500">No matching error entries.</p>
            )}
          </section>
        )}
      </div>
    </StaffDashboardLayout>
  );
}
