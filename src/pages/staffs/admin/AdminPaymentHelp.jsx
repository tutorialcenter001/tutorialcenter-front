import { Link } from "react-router-dom";
import {
  CreditCardIcon,
  QuestionMarkCircleIcon,
} from "@heroicons/react/24/outline";
import StaffDashboardLayout from "../../../components/private/staffs/DashboardLayout.jsx";

const TRANSFER_FLOW_STEPS = [
  {
    step: "1 · Initiated",
    description: "Reference created",
    cardClass:
      "rounded-lg bg-slate-100 p-3 text-slate-900 dark:bg-slate-700 dark:text-white",
  },
  {
    step: "2 · Awaiting confirmation",
    description: "Payer marks it paid",
    cardClass:
      "rounded-lg bg-amber-50 p-3 text-amber-950 dark:bg-amber-950 dark:text-amber-100",
  },
  {
    step: "3 · Approved",
    description: "Admin verifies the bank credit and approves",
    cardClass:
      "rounded-lg bg-emerald-50 p-3 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100",
  },
];

const TRANSFER_STATUS_GLOSSARY = [
  {
    term: "Initiated",
    definition:
      "A transfer reference was created. The payer has not marked it as paid. This does not tell you whether the money reached the bank.",
  },
  {
    term: "Awaiting confirmation",
    definition:
      "The payer marked the transfer as paid. Check that the money actually arrived before approving.",
  },
  {
    term: "Approved",
    definition:
      "The transfer is recorded as confirmed in Tutorial Center. Do not approve it again.",
  },
  {
    term: "Rejected",
    definition:
      "The transfer was not approved. Open its details to read the review reason.",
  },
  {
    term: "Cancelled / refunded",
    definition:
      "The payment is closed. Open its details to check which status applies.",
  },
];

const APPROVAL_CHECKLIST_STEPS = [
  "Search by reference. Check the student or ward, the course, and the amount. A guardian payment may cover more than one course or ward under one reference. If several rows share the reference, verify the full bank credit against the combined amount and confirm which wards and courses it covers. If you cannot confirm the whole group, leave it for reconciliation.",
  "Match the transfer against the actual credit in the bank account. A screenshot, a listed course, or a claim is not proof that the funds arrived.",
  "As an admin, select Review, then Approve. Enter the confirmed amount and select Approve payment. You can review an Initiated transfer without waiting for the payer to claim it once you have verified the credit.",
  "Refresh and confirm the same payment shows Approved. If two rows disagree, compare the payment ID as well as the reference before acting again.",
];

export default function AdminPaymentHelp() {
  return (
    <StaffDashboardLayout
      pagetitle="Admin Payment Help"
      backPath="/staffs/help"
      backLabel="Admin Help"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <section className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#BB9E7F]">
                <QuestionMarkCircleIcon className="w-4 h-4" />
                <span>Tutorial Center · Admin Help</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#09314F] dark:text-white">
                Admin Payment Help
              </h1>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Operational guidelines and visual walkthroughs for reviewing direct bank transfers.
              </p>
            </div>

            <Link
              to="/staffs/payments"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#09314F] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0c3f66] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09314F]"
            >
              <CreditCardIcon className="w-4 h-4" />
              <span>Open Payments</span>
            </Link>
          </div>
        </section>

        <section
          aria-labelledby="bank-transfer-reviews-heading"
          className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 shadow-sm"
        >
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Finance &amp; Reconciliation
            </p>
            <h2
              id="bank-transfer-reviews-heading"
              className="text-xl font-bold text-[#09314F] dark:text-white"
            >
              Bank Transfer Reviews
            </h2>
          </div>

          <details
            open
            className="mt-5 rounded-2xl border border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-900/40"
          >
            <summary className="cursor-pointer rounded-2xl px-4 py-3 text-sm font-bold text-[#09314F] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-white">
              Help: How bank transfer reviews work
            </summary>

            <div className="space-y-4 border-t border-gray-200 px-4 py-4 text-sm leading-relaxed text-gray-700 dark:border-gray-700 dark:text-gray-200">
              <p>
                The Bank Transfer Reviews queue on the Payments page is for direct transfers to Tutorial Center. For a Paystack payment, including a transfer made inside Paystack checkout, search the main payments table by its reference.
              </p>

              <figure
                className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800"
                data-guide-flow="true"
              >
                <figcaption className="mb-2 font-bold text-[#09314F] dark:text-white">
                  From reference to approval
                </figcaption>
                <ol
                  className="grid gap-2 sm:grid-cols-3"
                  aria-label="Typical direct transfer review"
                >
                  {TRANSFER_FLOW_STEPS.map(({ step, description, cardClass }) => (
                    <li key={step} className={cardClass}>
                      <span className="block text-xs font-bold uppercase">
                        {step}
                      </span>
                      {description}
                    </li>
                  ))}
                </ol>
                <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">
                  Step 2 is optional if an admin already verified the bank credit for the exact transfer.
                </p>
              </figure>

              <dl className="grid gap-3 sm:grid-cols-2">
                {TRANSFER_STATUS_GLOSSARY.map(({ term, definition }) => (
                  <div
                    key={term}
                    className="rounded-xl border border-gray-200/80 dark:border-gray-700/80 bg-white/70 dark:bg-gray-800/50 p-3"
                  >
                    <dt className="font-bold text-[#09314F] dark:text-white">
                      {term}
                    </dt>
                    <dd className="mt-1 text-gray-600 dark:text-gray-300">
                      {definition}
                    </dd>
                  </div>
                ))}
              </dl>

              <div>
                <p className="font-bold text-[#09314F] dark:text-white">
                  How to approve a verified transfer
                </p>
                <ol className="mt-2 list-decimal space-y-1.5 pl-5">
                  {APPROVAL_CHECKLIST_STEPS.map((stepText, index) => (
                    <li key={index}>{stepText}</li>
                  ))}
                </ol>
              </div>

              <figure
                className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800"
                data-guide-example="true"
              >
                <figcaption className="mb-2 font-bold text-[#09314F] dark:text-white">
                  Example: One student, two courses, one confirmed credit
                </figcaption>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="rounded-lg bg-emerald-50 p-3 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100">
                    <strong className="block">JAMB · Bank credit matched</strong>
                    Approve the JAMB reference if it is not already approved.
                  </div>
                  <div className="rounded-lg bg-amber-50 p-3 text-amber-950 dark:bg-amber-950 dark:text-amber-100">
                    <strong className="block">WAEC · No matching credit</strong>
                    Leave WAEC open. Do not reuse the JAMB credit.
                  </div>
                </div>
                <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">
                  If the payer says they already sent the WAEC transfer, check its existing reference. Do not ask them to pay again while you check.
                </p>
              </figure>
            </div>
          </details>
        </section>
      </div>
    </StaffDashboardLayout>
  );
}
