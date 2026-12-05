import React from "react";
import { render, screen, fireEvent, within } from "@testing-library/react";
import axios from "axios";
import BootcampManagement from "./BootcampManagement";

jest.mock("@iconify/react", () => ({
  Icon: (props) => <span data-testid="icon" {...props} />,
}));

jest.mock("../../../components/private/staffs/DashboardLayout.jsx", () => {
  return function MockLayout({ children }) {
    return <div data-testid="staff-layout">{children}</div>;
  };
});

jest.mock("../../../components/private/staffs/AdminMasterclassModal.jsx", () => {
  return function MockClassModal() {
    return null;
  };
});

jest.mock("axios", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
  get: jest.fn(),
  post: jest.fn(),
  delete: jest.fn(),
}));

describe("BootcampManagement", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();
    localStorage.setItem("staff_token", "staff-token");
    localStorage.setItem("staff_role", "admin");

    axios.get.mockImplementation((url) => {
      if (url.includes("/api/admin/bootcamp/schedules/") && url.includes("/joins")) {
        return Promise.resolve({
          data: {
            success: true,
            data: {
              summary: {
                date: "2026-11-30",
                unique_students: 12,
                total_clicks: 16,
                rejoins: 4,
                rejoining_students: 3,
              },
              joins: [
                {
                  id: 1,
                  full_name: "Chinedu Okeke",
                  phone: "08031234567",
                  click_count: 3,
                  rejoin_count: 2,
                  is_rejoin: true,
                  last_joined_at: "2026-11-30T17:15:00Z",
                },
              ],
            },
          },
        });
      }
      if (url.includes("/api/admin/bootcamp/schedules")) {
        return Promise.resolve({
          data: {
            success: true,
            data: [
              {
                id: 1,
                class_schedule_id: 101,
                subject_id: 1,
                day_of_week: "monday",
                label: "JAMB — Use of English",
                exam_tag: "JAMB",
                class_title: "JAMB - Use of English",
                tutor_name: "Blessing Adeyemi",
                schedule_text: "Monday • 5:00 PM - 7:00 PM",
                join_link: "https://zoom.us/j/jamb-eng",
                join_token: "cls-tok-eng-1",
                join_stats: {
                  date: "2026-11-30",
                  unique_students: 12,
                  total_clicks: 16,
                  rejoins: 4,
                  rejoining_students: 3,
                },
              },
            ],
          },
        });
      }
      if (url.includes("/api/admin/bootcamp/available-schedules")) {
        return Promise.resolve({
          data: {
            success: true,
            data: [
              {
                class_schedule_id: 202,
                subject_id: 9,
                day_of_week: "friday",
                label: "WAEC — Chemistry",
                exam_tag: "WAEC",
                class_title: "WAEC - Chemistry",
                tutor_name: "Tunde Bakare",
                schedule_text: "Friday • 4:00 PM - 6:00 PM",
                join_link: "https://zoom.us/j/waec-chem",
              },
            ],
          },
        });
      }
      if (url.includes("/api/subjects")) {
        return Promise.resolve({
          data: {
            subjects: [
              { id: 1, name: "Use of English", courses: [{ id: 1, title: "JAMB" }] },
              { id: 9, name: "Chemistry", courses: [{ id: 2, title: "WAEC" }] },
            ],
          },
        });
      }
      if (url.endsWith("/api/admin/bootcamp/participants/17/subject-performance")) {
        return Promise.resolve({
          data: { data: {
            totals: { completed_tests: 3, correct: 25, wrong: 10, skipped: 7, total_questions: 42, time_taken_seconds: 990, attempts_missing_breakdown: 0 },
            subjects: [
              { key: "subject:1", subject: "JAMB Mathematics", completed_tests: 2, correct: 9, wrong: 1, skipped: 2, total_questions: 12, time_taken_seconds: 450, exam_score_percent: 75, highest_score: true },
              { key: "subject:2", subject: "Use of English", completed_tests: 1, correct: 16, wrong: 9, skipped: 5, total_questions: 30, time_taken_seconds: 540, exam_score_percent: 53.3, highest_score: false },
            ],
          } },
        });
      }
      if (url.endsWith("/api/admin/bootcamp/participants")) {
        return Promise.resolve({
          data: { data: [
            { id: 17, full_name: "Sample Participant", phone_raw: "08000000000", completed_cbts_count: 3, total_points: 25 },
            { id: 18, full_name: "New Participant", phone_raw: "08000000001", completed_cbts_count: 0, total_points: 0 },
          ] },
        });
      }
      if (url.endsWith("/api/admin/bootcamp/participants/18/subject-performance")) {
        return Promise.resolve({ data: { data: { totals: { completed_tests: 0 }, subjects: [] } } });
      }
      if (url.endsWith("/api/admin/bootcamp/cbts/10")) {
        return Promise.resolve({
          data: {
            data: {
              cbt: { id: 10, title: "CBT 1 - JAMB Use of English" },
              attempts: [
                {
                  id: 1, rank: 1, full_name: "Sample Student", score: 6, total_questions: 10,
                  time_taken_seconds: 220,
                  answer_breakdown: { correct: 6, wrong: 0, skipped: 4 },
                },
                {
                  id: 2, rank: 2, full_name: "Older Attempt", score: 3, total_questions: 10,
                  time_taken_seconds: 232, answer_breakdown: null,
                },
              ],
            },
          },
        });
      }
      if (url.includes("/api/admin/bootcamp/cbts")) {
        return Promise.resolve({
          data: {
            data: [
              {
                id: 10,
                subject_id: 1,
                title: "CBT 1 - JAMB Use of English",
                subject_label: "JAMB Use of English",
                exam_date: "2026-11-30",
                access_token: "abc123token",
                duration_minutes: 20,
                is_active: true,
                is_open: true,
                questions_count: 20,
                submitted_attempts_count: 4,
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: { data: [] } });
    });
  });

  test("renders dynamic Bootcamp subjects with resolved lead tutor and CBT card", async () => {
    render(<BootcampManagement />);

    expect(await screen.findByText("Bootcamp Command Center")).toBeInTheDocument();
    expect(await screen.findByText("Blessing Adeyemi")).toBeInTheDocument();
    expect(screen.queryByText("Olugbenga Raymond")).not.toBeInTheDocument();
    expect(screen.getByText("CBT 1 - JAMB Use of English")).toBeInTheDocument();
    expect(screen.getByText(/Exam Date: 2026-11-30/i)).toBeInTheDocument();
    expect(screen.getByText("Create Bootcamp CBT")).toBeInTheDocument();
    expect(axios.get).not.toHaveBeenCalledWith(
      expect.stringContaining("/api/admin/classes/all"),
      expect.anything()
    );
  });

  test("shows each student's counts and distinguishes unavailable counts from zero", async () => {
    render(<BootcampManagement />);
    fireEvent.click(await screen.findByRole("button", { name: /Results \(4\)/i }));

    const table = await screen.findByRole("table", { name: /Bootcamp CBT results by student/i });
    expect(within(table).getByRole("columnheader", { name: "Skipped" })).toBeInTheDocument();
    const sample = within(table).getByRole("row", { name: /Sample Student/ });
    expect(within(sample).getAllByRole("cell").slice(3, 7).map((cell) => cell.textContent))
      .toEqual(["6 / 10", "6", "0", "4"]);
    const older = within(table).getByRole("row", { name: /Older Attempt/ });
    expect(within(older).getAllByLabelText("Not available")).toHaveLength(2);
  });

  test("shows weighted subject performance and time for one student at a time", async () => {
    render(<BootcampManagement />);
    fireEvent.click(await screen.findByRole("button", { name: /Participants & PIN Reset/i }));
    const open = await screen.findByRole("button", { name: "Subject results for Sample Participant" });
    expect(axios.get).not.toHaveBeenCalledWith(expect.stringContaining("/subject-performance"), expect.anything());
    fireEvent.click(open);
    const maths = await screen.findByRole("article", { name: "JAMB Mathematics" });
    expect(within(maths).getByText("75% exam score")).toBeInTheDocument();
    expect(within(maths).getByText("Highest exam score")).toBeInTheDocument();
    expect(maths).toHaveTextContent(/Correct\s*9/i);
    expect(maths).toHaveTextContent(/Wrong\s*1/i);
    expect(maths).toHaveTextContent(/Skipped\s*2/i);
    expect(within(maths).getByText("7m 30s")).toBeInTheDocument();
    expect(screen.getByText("16m 30s")).toBeInTheDocument();
    expect(within(screen.getByRole("article", { name: "Use of English" })).queryByText("Highest exam score")).not.toBeInTheDocument();
    expect(open).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(screen.getByRole("button", { name: "Subject results for New Participant" }));
    expect(await screen.findByText("No completed Bootcamp tests for this student yet.")).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "JAMB Mathematics" })).not.toBeInTheDocument();
  });

  test("does not show individual subject results to customer support", async () => {
    localStorage.setItem("staff_role", "csa");
    render(<BootcampManagement />);
    fireEvent.click(await screen.findByRole("button", { name: /Participants & PIN Reset/i }));
    expect(await screen.findByText("Sample Participant")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Subject results for/ })).not.toBeInTheDocument();
  });

  test("hides mutating action buttons for read-only COO role while keeping copy links", async () => {
    localStorage.setItem("staff_role", "coo");

    render(<BootcampManagement />);

    expect(await screen.findByText("Blessing Adeyemi")).toBeInTheDocument();
    expect(screen.queryByText("Create Bootcamp CBT")).not.toBeInTheDocument();
    expect(screen.queryByText("Add Schedule")).not.toBeInTheDocument();
    expect(screen.queryByText("Mirror Schedule")).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Remove JAMB/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Edit Questions")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Copy Class Link/i })).toBeInTheDocument();
  });

  test("admin mirrors an already-created Master Class schedule via Add Schedule modal", async () => {
    axios.post.mockResolvedValueOnce({ data: { success: true, data: { id: 2 } } });

    render(<BootcampManagement />);

    expect(await screen.findByText("Blessing Adeyemi")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Add Schedule/i }));

    expect(await screen.findByText(/Add Schedule to Bootcamp/i)).toBeInTheDocument();
    const selectEl = await screen.findByLabelText(/Master Class Schedule/i);
    expect(selectEl).toHaveTextContent(/WAEC — Chemistry/i);
    expect(selectEl).not.toHaveTextContent(/1-on-1/i);

    fireEvent.click(await screen.findByRole("button", { name: /Mirror in Bootcamp/i }));

    await screen.findByText(/Class schedule added to Bootcamp/i);
    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining("/api/admin/bootcamp/schedules"),
      { class_schedule_id: 202 },
      expect.any(Object)
    );
  });

  test("opens Create Bootcamp CBT modal, auto-sets 1-day window, and posts exam_date + subject_id", async () => {
    render(<BootcampManagement />);

    expect(await screen.findByText("Blessing Adeyemi")).toBeInTheDocument();
    const createBtn = screen.getByRole("button", { name: /Create Bootcamp CBT/i });
    fireEvent.click(createBtn);

    expect(await screen.findByText(/20 Slots/i)).toBeInTheDocument();
    expect(screen.getByText(/Exam Date \(1-Day Test\)/i)).toBeInTheDocument();

    const dateInput = screen.getByLabelText(/Exam Date \(1-Day Test\)/i);
    fireEvent.change(dateInput, { target: { value: "2026-12-05" } });

    const opensAtInput = screen.getByLabelText(/Opens At \(1-Day Window\)/i);
    const closesAtInput = screen.getByLabelText(/Closes At \(Auto-Expiry\)/i);
    expect(opensAtInput.value).toBe("2026-12-05T00:00");
    expect(closesAtInput.value).toBe("2026-12-05T23:59");

    fireEvent.change(opensAtInput, { target: { value: "2026-12-05T14:31" } });
    fireEvent.change(closesAtInput, { target: { value: "2026-12-05T15:00" } });
    fireEvent.change(screen.getByPlaceholderText(/Enter question\.\.\./i), {
      target: { value: "Sample time check Q?" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Option A\.\.\./i), {
      target: { value: "Yes" },
    });
    fireEvent.change(screen.getByPlaceholderText(/Option B\.\.\./i), {
      target: { value: "No" },
    });

    axios.post.mockResolvedValueOnce({ data: { success: true, data: { id: 99 } } });
    fireEvent.click(screen.getByRole("button", { name: /Publish CBT/i }));

    await screen.findByText(/Bootcamp CBT created/i);
    const postedPayload = axios.post.mock.calls.find(([url]) =>
      url.includes("/api/admin/bootcamp/cbts")
    )?.[1];
    expect(postedPayload.subject_id).toBe(1);
    expect(postedPayload.exam_date).toBe("2026-12-05");
    expect(postedPayload.starts_at).toBe("2026-12-05T14:31:00+01:00");
    expect(postedPayload.expires_at).toBe("2026-12-05T15:00:00+01:00");
  });

  test("shows tracked Joined vs Rejoins counts, opens View Log modal, and copies tracked class URL", async () => {
    Object.assign(navigator, {
      clipboard: { writeText: jest.fn() },
    });

    render(<BootcampManagement />);

    expect(await screen.findByText("12 Joined")).toBeInTheDocument();
    expect(screen.getByText("4 Rejoins")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Copy Class Link/i }));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      expect.stringContaining("/bootcamp/class/cls-tok-eng-1")
    );

    fireEvent.click(screen.getByRole("button", { name: /View Log/i }));
    expect(await screen.findByText("Chinedu Okeke")).toBeInTheDocument();
    expect(screen.getByText(/1st join \+ 2 rejoins/i)).toBeInTheDocument();
  });
});
