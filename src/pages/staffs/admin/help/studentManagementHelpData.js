export const ARCHITECTURE_FLOW = [
  {
    step: "1 · Directory (/staffs/manage-students)",
    summary:
      "Filter by stat cards, search by name/email/code, and click the Eye button on a student row—or click Create / Recover.",
    cardClass:
      "rounded-xl bg-slate-100 p-3.5 text-slate-900 dark:bg-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700",
  },
  {
    step: "2 · Profile Modal (Eye Button)",
    summary:
      "View/edit student profile & photo, suspend/restore, approve/terminate pending TMP enrollments, manage guardians/advisors, adjust subjects, repair JAMB mismatches, or recover a payment.",
    cardClass:
      "rounded-xl bg-amber-50 p-3.5 text-amber-950 dark:bg-amber-950/60 dark:text-amber-100 border border-amber-200 dark:border-amber-800",
  },
  {
    step: "3 · Create / Extend / Recover (/staffs/create-student)",
    summary:
      "Switch between Recover (triage failed/pending payments & incomplete signups), Extend / Renew (extend active days or renew courses), and Create (register paid, scholarship FREE-GRANT-, or free FREE- students).",
    cardClass:
      "rounded-xl bg-emerald-50 p-3.5 text-emerald-950 dark:bg-emerald-950/60 dark:text-emerald-100 border border-emerald-200 dark:border-emerald-800",
  },
];

export const SUBPAGES_OVERVIEW = [
  {
    id: "directory",
    title: "Student Directory",
    route: "/staffs/manage-students",
    purpose:
      "Central roster showing all students, status badges (Active, Inactive, Pending Approval, Terminated, Suspended), enrollment codes (TMP-... vs permanent codes), contact details, and expiry dates.",
    access:
      "Admins, COO, CSA, and read-only moderators can view; Create / Recover and mutating actions are hidden for read-only staff.",
  },
  {
    id: "profile-modal",
    title: "Student Profile & Controls Modal",
    route: "Opened via the Eye button on any student row",
    purpose:
      "Complete per-student workspace: personal profile & photo editing, account suspension/restoration, pending enrollment approval/termination, guardian & advisor links, curriculum-capped subject editing, JAMB 25-to-4 repair / manual subject confirmation, and inline payment recovery.",
    access:
      "Advisors & read-only staff see view-only profile info and Guardian/Advisor sections (excluding Edit Profile & Suspend); Subject Add/Swap/Remove & JAMB Repair require Administrator role.",
  },
  {
    id: "create-recover-extend",
    title: "Create, Extend / Renew & Recover Hub",
    route: "/staffs/create-student",
    purpose:
      "Three-tab operations workbench opened from the Create / Recover button. Defaults to Recover mode to clear pending/broken registrations, with tabs to Extend / Renew course validity or Create new Paid, Scholarship, and Free Grant enrollments.",
    access:
      "Administrative staff roles only (redirects read-only roles off Create / Recover).",
  },
];

export const DIRECTORY_BUTTONS = [
  {
    button: "Total Students / Active Students / Inactive Students / Suspended (Top Stat Cards)",
    section: "directory",
    role: "All viewing staff",
    whatItDoes:
      "Acts as the status filter toggle for the student table. Clicking a card highlights it with a colored ring and filters the roster to that group. Clicking Active Students or Inactive Students also switches the 4th column from Phone Number to Expiry Date. Click the active card again to reset back to All.",
    caution:
      "Only these 4 stat cards filter by account/payment status; the sliders icon next to search is currently non-interactive.",
  },
  {
    button: "Search Input (Search by name, email...)",
    section: "directory",
    role: "All viewing staff",
    whatItDoes:
      "Filters loaded student records live on the page by full name, email address, or enrollment code (such as TMP-ENR-... or permanent codes), and automatically resets pagination to Page 1.",
  },
  {
    button: "Filter Icon Button (Adjustments / Sliders beside Search)",
    section: "directory",
    role: "UI quirk notice",
    whatItDoes:
      "Decorative icon button next to the search box—it currently has no click handler attached. Use the 4 Top Stat Cards above it whenever you want to filter by Active, Inactive, or Suspended status.",
  },
  {
    button: "Create / Recover (Gradient Button)",
    section: "directory",
    role: "Admins (hidden for read-only staff)",
    whatItDoes:
      "Navigates directly to /staffs/create-student so you can triage failed/pending payments, complete unpaid signups, extend course access, or manually register a paid or complimentary student.",
  },
  {
    button: "Eye Icon (View student profile — right side of each row/card)",
    section: "directory",
    role: "All viewing staff",
    whatItDoes:
      "Fetches full student details, courses, subjects, guardians, advisors, and payment recovery history, then opens the Student Profile Modal. Clicking the student name or capsule text does not open the modal—you must click the Eye icon.",
  },
  {
    button: "Pagination Arrows (<, Page Numbers, >) & 10 / page badge",
    section: "directory",
    role: "All viewing staff",
    whatItDoes:
      "Steps through students 10 rows at a time. Note that the 10 / page indicator on the bottom-right is a fixed display badge (not a dropdown selector).",
  },
];

export const PROFILE_MODAL_GROUPS = [
  {
    group: "Profile, Avatar & Account Status",
    items: [
      {
        button: "Suspend Student / Restore Student (Top-right overlay button)",
        role: "Admin only (hidden for Advisor & read-only staff)",
        whatItDoes:
          "Suspend prompts for confirmation, soft-deletes the student account, grays out the profile, and blocks student access. Restore reactivates a suspended student immediately.",
      },
      {
        button: "Edit Profile / Save Changes / Cancel Edit",
        role: "Admin only",
        whatItDoes:
          "Edit Profile unlocks First Name, Last Name, Email, Phone Number, Department, Date of Birth, Gender, Location, and Address (Registration Date and Account Status always stay locked). Save Changes submits updates (using multipart FormData if a new image was picked). Cancel Edit discards unsaved changes; Close View closes the modal.",
      },
      {
        button: "Upload Student Image / Change Photo (Avatar hover or link below photo)",
        role: "Admin only (appears inside Edit Profile mode)",
        whatItDoes:
          "Opens a file picker (accepts image/*) to preview and attach a new student profile photo before clicking Save Changes.",
      },
    ],
  },
  {
    group: "Pending Enrollment Activation",
    items: [
      {
        button: "Approve & Register Subjects (Green button on pending/TMP enrollment card)",
        role: "Admin only",
        whatItDoes:
          "Converts a temporary TMP code into a permanent enrollment ID, sets the enrollment active, marks any pending/initiated payment successful, and syncs saved subjects without adding >4 JAMB catalogue rows.",
      },
      {
        button: "Terminate (Unpaid/Expired) (Red button beside Approve)",
        role: "Admin only",
        whatItDoes:
          "Prompts confirmation, then cancels the unconfirmed pending enrollment and invalidates its temporary code.",
      },
    ],
  },
  {
    group: "Guardians & Advisors",
    items: [
      {
        button: "Add Guardian -> Select Existing / Create New",
        role: "Staff (hidden for read-only staff)",
        whatItDoes:
          "Opens the Add Guardian modal. Select Existing links an already-registered guardian plus Relationship (Parent, Relative, Other). Create New registers a new guardian account (First Name, Surname, Gender required) and links them immediately.",
      },
      {
        button: "Trash Icon next to a Guardian",
        role: "Staff (hidden for read-only staff)",
        whatItDoes:
          "Prompts confirmation and unlinks that guardian from the student without deleting the guardian's own account.",
      },
      {
        button: "Assign Advisor -> Select Advisor & Role Designation",
        role: "Staff (hidden for read-only staff)",
        whatItDoes:
          "Opens the Assign Advisor modal, lets you choose a staff advisor from the directory and enter a role label (default: advisor), then assigns them.",
      },
      {
        button: "Trash Icon next to an Advisor",
        role: "Staff (hidden for read-only staff)",
        whatItDoes:
          "Prompts confirmation and unassigns the advisor from this student.",
      },
    ],
  },
  {
    group: "Enrolled Subjects & JAMB Repair",
    items: [
      {
        button: "Add Subject (X/Y) (Green button on course card; locks at Max Reached 4 or 9)",
        role: "Admin only",
        whatItDoes:
          "Opens Add Subject to Enrollment for that specific course. Lists only un-enrolled curriculum subjects (JAMB courses pull from JAMB; WAEC/NECO/GCE pull from the GCE O-Level list). Requires a mandatory >=5-character reason that appears as a login notice to the student.",
      },
      {
        button: "Swap / Substitute Icon (on each subject chip)",
        role: "Admin only",
        whatItDoes:
          "Opens Substitute Enrolled Subject. Replaces the chosen subject with another curriculum subject in one atomic step, disenrolling active sessions and unsubmitted assessments for the old subject while logging the >=5-character student-visible reason.",
      },
      {
        button: "Remove Icon (on each subject chip)",
        role: "Admin only",
        whatItDoes:
          "Opens Remove Subject from Enrollment. Removes the subject from active classes and unsubmitted assessments (preserving past graded submissions/exam history) and logs a >=5-character reason shown to the student.",
      },
      {
        button: "Match subjects to payment / Confirm JAMB subjects (Amber repair trigger when JAMB > 4 or 0)",
        role: "Admin only",
        whatItDoes:
          "Loads /jamb-repair/preview. If linked Bank Transfer, server selected_subjects, or Paystack metadata cleanly matches 1–4 subjects, displays Keep vs Remove and activates Apply payment subjects (setting acknowledged_at so the student does not get 21 popups). If payment metadata is missing without conflict, reveals Confirm subjects manually -> lets you pick 1–4 subjects + >=5-char audit reason and click Confirm selected JAMB subjects.",
        caution:
          "If two non-renewal registration payments disagree (409 conflict), Manual Confirm is intentionally hidden—audit Payments first so the wrong subjects are never deleted.",
      },
      {
        button: "Reload preview (inside JAMB repair panel)",
        role: "Admin only",
        whatItDoes:
          "Re-fetches fresh preview state and security revision token after a stale state (409) or payment update.",
      },
    ],
  },
  {
    group: "Inline Payments & Recovery",
    items: [
      {
        button: "Recover Payment -> Confirm Recovery / Cancel",
        role: "Admin only (when viewing pending/failed payment rows)",
        whatItDoes:
          "Expands inline recovery fields for that student's non-successful payment: Student Payment Date & Time, Gateway Reference, and Reason for Recovery. Confirm Recovery calls registration-recovery to verify and activate access.",
      },
    ],
  },
];

export const CREATE_RECOVER_EXTEND_GROUPS = [
  {
    group: "Header & Top Mode Switcher (/staffs/create-student)",
    items: [
      {
        button: "Back -> Student Management",
        role: "Admin",
        whatItDoes: "Returns to /staffs/manage-students.",
      },
      {
        button: "Create | Extend / Renew | Recover (Top Mode Toggle Pill)",
        role: "Admin",
        whatItDoes:
          "Switches sub-modes on the same screen. Defaults to Recover when first opened; Extend / Renew fetches active/expired student enrollments; Create opens the manual registration & autofill completion form.",
      },
    ],
  },
  {
    group: "Mode 1 · Recover Subpage",
    items: [
      {
        button: "Search / X Clear / Refresh Icon",
        role: "Admin",
        whatItDoes:
          "Searches recoverable payments and incomplete signups by Email, Phone, Name, Gateway Reference, or Payment ID (filtering out rejected/cancelled bank transfers). Clear (X) resets the query and reloads all records; Refresh re-queries the backend.",
      },
      {
        button: "Filter Tabs: All Records | Incomplete Signups | Pending Payments | Payments Missing Courses",
        role: "Admin",
        whatItDoes:
          "Filters loaded triage cards: Pending Payments (have course & subjects, awaiting payment recovery), Payments Missing Courses (money exists, no course/subjects linked), and Incomplete Signups (signed up, unpaid, no active enrollment).",
      },
      {
        button: "Recover (Gradient button on complete Pending/Failed payment cards)",
        role: "Admin",
        whatItDoes:
          "Opens Confirm Registration Recovery modal displaying Amount, Method, Paid vs Verified audit timestamps, Course Access Validity Starts From (Today [Recommended] so student doesn't lose days waiting vs Payment Date [Backdated]), Gateway Reference, and Recovery Reason -> Confirm & Recover.",
      },
      {
        button: "Complete (Gold/Navy button on Incomplete Signups or Payments Missing Courses)",
        role: "Admin",
        whatItDoes:
          "Prefills the student's biodata, avatar, and (if a payment exists) payment ID, reference, and amount, then switches automatically into Create mode so you finish picking course, exam track, subjects, and credentials.",
      },
    ],
  },
  {
    group: "Mode 2 · Extend / Renew Subpage",
    items: [
      {
        button: "Search / Clear Search Filter / Refresh Icon",
        role: "Admin",
        whatItDoes:
          "Searches students by Name, Phone, Email, or numeric Student ID (shows up to 30 by default when search is blank) and renders each student's course expiry cards.",
      },
      {
        button: "Enroll Student / Assign Course & Subjects ->",
        role: "Admin (on students with 0 enrollments)",
        whatItDoes:
          "Prefills that existing student inside Create mode so you can attach a course, subjects, billing cycle, and payment or grant.",
      },
      {
        button: "Renew Course / Renew / Paid Ext",
        role: "Admin (on Expired or Active courses)",
        whatItDoes:
          "Opens Renew Course modal with Payer selection (Student TC-, Guardian TCG-, Scholarship FREE-GRANT-, Free Grant FREE-), Generate Reference helper button, Billing Cycle, Amount Paid, Payment Method (including Free Grant), and mandatory Audit Reason.",
      },
      {
        button: "Extend Time",
        role: "Admin (on Active courses)",
        whatItDoes:
          "Opens Extend Access modal supporting Preset durations or Custom End Date / Days, optional Paid Extension toggle (with Payer & Reference generator buttons), and mandatory Extension Reason -> Confirm Extension / Confirm Extension & Payment.",
      },
    ],
  },
  {
    group: "Mode 3 · Create Subpage & Verification Modal",
    items: [
      {
        button: "Clear Autofill (on Completing Incomplete Registration banner)",
        role: "Admin (visible only when jumped from Complete / Enroll Student)",
        whatItDoes:
          "Clears all prefilled student/payment links and resets the form to a blank new student creation.",
      },
      {
        button: "Select All | Clear & Subject Checkboxes",
        role: "Admin",
        whatItDoes:
          "Checks all currently visible subjects for the chosen course or clears selections. Note: JAMB enforces a 1–4 subject cap on the backend (Select All on a 25-subject JAMB catalogue will trigger a 422 cap error—only pick 1 to 4 JAMB subjects).",
      },
      {
        button: "Target Exam Board / Track Buttons (WAEC | NECO | GCE | JAMB)",
        role: "Admin",
        whatItDoes:
          "Sets the exam_track saved onto the student's enrollment.",
      },
      {
        button: "Paid Enrollment vs Free / Complimentary Toggle",
        role: "Admin",
        whatItDoes:
          "Paid Enrollment requires Amount Paid (>=0) + Reference Code + Payment Method. Free / Complimentary sets Amount to 0, skips required payment fields, and records a manual grant/waiver.",
      },
      {
        button: "Use Standard Fee & Reference Generators: Student (TC-) | Guardian (TCG-) | Scholarship (FREE-GRANT-) | Free (FREE-)",
        role: "Admin (inside Paid Enrollment view)",
        whatItDoes:
          "Use Standard Fee fills the calculated course fee for the chosen billing cycle. Student (TC-) / Guardian (TCG-) generate official transfer reference formats. Scholarship (FREE-GRANT-) and Free (FREE-) auto-generate an integer grant reference AND reset Amount Paid to 0.",
      },
      {
        button: "Profile Picture Input & Remove Button",
        role: "Admin",
        whatItDoes:
          "Uploads an optional student photo via multipart FormData; Remove clears the selected file back to any existing/default avatar.",
      },
      {
        button: "Show/Hide Password (Eye) | Generate Strong Password | Copy Password",
        role: "Admin",
        whatItDoes:
          "Password (>=8 chars + confirmation) is required for brand-new accounts, and optional when completing an existing prefilled student (leave blank to keep the student's existing password). Generate Strong Password fills both fields securely; Copy Password copies it to clipboard.",
      },
      {
        button: "Submit Button (Register Paid Student / Create Complimentary Student / Complete Student Registration)",
        role: "Admin",
        whatItDoes:
          "Runs client validation, posts to /api/admin/students/complimentary-registration, refreshes recovery records, and opens the Verify Student Contact modal.",
      },
      {
        button: "Verify Student Contact Modal -> Email Token | Phone OTP | Verify | Skip for Now",
        role: "Admin (opens immediately after Create succeeds)",
        whatItDoes:
          "Lets you verify the newly created account immediately if you have the emailed token or 6-digit phone OTP, or click Skip for Now so the student verifies on their own login.",
      },
    ],
  },
];

export const ERROR_PLAYBOOK = [
  {
    id: "max-subjects",
    category: "Subjects",
    error: '"Maximum allowable limit of 4 subjects for JAMB" (or 9 for O-Levels) / 422',
    why: "Curriculum limit already reached, or Select All was clicked on a JAMB course in Create mode.",
    whatNext:
      "Do not try to add another subject directly. In the Profile Modal, click the Swap icon on an existing subject chip to substitute it, or Remove one first. In Create mode, uncheck extras so only 1–4 JAMB subjects are selected.",
  },
  {
    id: "reason-short",
    category: "Subjects & Repair",
    error: '"A valid reason (minimum 5 characters) is mandatory" / Confirm button stays disabled',
    why: "Reason field is blank or shorter than 5 characters, or no replacement subject was picked.",
    whatNext:
      "Pick a subject from the dropdown/checkboxes and enter at least 5 characters explaining the change (remember: Add/Swap/Remove reasons are shown to the student upon login).",
  },
  {
    id: "jamb-conflict-409",
    category: "JAMB Repair",
    error: '"Linked registration payments disagree on the subject list" (409) — no Manual Confirm button shown',
    why: "Two confirmed non-renewal payments for the same JAMB enrollment saved different subject arrays, so auto-repair blocks guessing.",
    whatNext:
      "Do not delete subjects blindly. Open Payments (/staffs/payments), compare both payment IDs/references to confirm which payment reflects true registration (and reject/reconcile any duplicate/erroneous payment), or adjust subjects individually after auditing.",
  },
  {
    id: "jamb-missing-409",
    category: "JAMB Repair",
    error: '"No confirmed registration payment linked to this JAMB enrollment has a saved subject list" (409)',
    why: "Gateway/webhook dropped metadata on a legacy Paystack payment or transfer had no saved subject IDs.",
    whatNext:
      "Confirm the student's 1–4 chosen subjects via support/WhatsApp receipt, click Confirm subjects manually in the amber repair box, select 1–4 subjects, enter a >=5-char audit reason, and submit Confirm selected JAMB subjects.",
  },
  {
    id: "stale-preview-409",
    category: "JAMB Repair",
    error: '"The enrollment changed. Nothing was applied" / 409 Stale Preview',
    why: "Another staff member, tab, or payment webhook modified the enrollment after your preview opened (so the encrypted revision token rejected the write).",
    whatNext:
      "Click Reload preview (or close and re-open the student modal with the Eye button) to load live subjects before confirming again.",
  },
  {
    id: "duplicate-account-422",
    category: "Create / Recover",
    error: '"Email or phone has already been taken" (422 when submitting Create)',
    why: "The student already created a partial or unpaid signup earlier.",
    whatNext:
      "Switch from Create to Recover at the top toggle, search by that email or phone (check Incomplete Signups filter), and click Complete instead of creating a duplicate student.",
  },
  {
    id: "phone-format",
    category: "Create",
    error: '"Invalid phone number format (must be 7-14 digits)" or "Email or phone is required"',
    why: "Number length after country code isn't 7–14 digits, or both email and phone are blank.",
    whatNext:
      "Pick the right country code prefix, enter digits without extra symbols/country prefix duplication, and ensure at least one email or phone number is supplied.",
  },
  {
    id: "reference-invalid",
    category: "Payments & Renew",
    error: '"Payment reference code is required" / Duplicate reference error in Create, Extend, or Renew',
    why: "Reference field empty in Paid mode, or reference already belongs to another settled payment.",
    whatNext:
      "Search the reference on /staffs/payments first to avoid double-counting an already-settled transfer. For a scholarship/free grant, click Scholarship (FREE-GRANT-) or Free (FREE-) to generate a unique grant reference with Amount 0.",
  },
  {
    id: "recovery-failed",
    category: "Recover",
    error: '"Gateway Reference and Reason are required" or "Failed to recover payment" (422/404)',
    why: "Missing Paystack/bank reference, empty audit note, or the payment row was already settled/cancelled in another tab.",
    whatNext:
      "Confirm the exact settlement reference on Paystack Dashboard or bank statement, click the Refresh button in Recover (or refresh the Profile Modal), and verify whether the enrollment is already Active.",
  },
  {
    id: "role-restricted",
    category: "Permissions",
    error: '"Only administrators are authorized" or Edit / Suspend / Add Subject buttons missing',
    why: "Signed-in staff role is Course Advisor or Read-Only (COO / Moderator / Preview).",
    whatNext:
      "Only full admin role accounts can edit profiles, suspend/restore, approve/terminate pending enrollments, or manage/repair subjects. Escalate the ticket to an Administrator.",
  },
  {
    id: "unverified-contact",
    category: "Verification",
    error: 'Student gets "Please verify your email or phone number before enrolling" after admin creation',
    why: "Skip for Now was clicked on the post-create Verify Student Contact modal before entering OTP/token.",
    whatNext:
      "Have the student enter their verification code on login, or assist by pasting their Email Token / Phone OTP if available.",
  },
];
