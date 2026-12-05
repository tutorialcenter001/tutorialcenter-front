import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import axios from "axios";
import BootcampCbt from "./BootcampCbt";

const mockNavigate = jest.fn();

jest.mock(
  "react-router-dom",
  () => ({
    useParams: () => ({ token: "test-cbt-token" }),
    useNavigate: () => mockNavigate,
  }),
  { virtual: true }
);

jest.mock("@iconify/react", () => ({
  Icon: (props) => <span data-testid="icon" {...props} />,
}));

jest.mock("axios", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
  get: jest.fn(),
  post: jest.fn(),
}));

describe("BootcampCbt public page", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    localStorage.clear();

    axios.get.mockResolvedValue({
      data: {
        success: true,
        data: {
          id: 5,
          title: "Week 2 - JAMB Mathematics",
          subject_id: 2,
          subject_label: "JAMB Mathematics",
          exam_date: "2026-11-30",
          duration_minutes: 20,
          questions_count: 20,
          is_open: true,
        },
      },
    });
  });

  test("registers new student, shows 4-digit secret PIN card, then displays This Week / Last Week and Top 3 + pinned rank #4+", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          secret_pin: "4829",
          participant: { id: 11, full_name: "Chinedu Okafor", phone: "08012345678" },
          attempt: null,
          record: {
            subject_track: "jamb_maths",
            subject_label: "JAMB Mathematics",
            last_week: { title: "Week 1 - JAMB Maths", score: 15, total_questions: 20, time_taken_seconds: 500 },
            this_week: null,
          },
          leaderboard: {
            top_three: [
              { rank: 1, participant_id: 1, full_name: "Adaeze N.", score: 20, total_questions: 20, time_taken_seconds: 300, is_me: false },
              { rank: 2, participant_id: 2, full_name: "Tunde B.", score: 19, total_questions: 20, time_taken_seconds: 340, is_me: false },
              { rank: 3, participant_id: 3, full_name: "Zainab M.", score: 18, total_questions: 20, time_taken_seconds: 360, is_me: false },
            ],
            my_entry: {
              rank: 7,
              participant_id: 11,
              full_name: "Chinedu Okafor",
              score: 14,
              total_questions: 20,
              time_taken_seconds: 410,
              is_me: true,
            },
            total_participants: 12,
          },
          review: [],
        },
      },
    });

    render(<BootcampCbt />);

    const titles = await screen.findAllByText("Week 2 - JAMB Mathematics");
    expect(titles.length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByPlaceholderText(/Enter your full name/i), {
      target: { value: "Chinedu Okafor" },
    });
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. 08012345678/i), {
      target: { value: "08012345678" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Register & Get Secret PIN/i }));

    expect(await screen.findByText("4829")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /I Have Saved It/i }));

    expect(await screen.findByText(/Welcome, Chinedu Okafor/i)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /Exam Indemnity & Integrity Notice/i })
    ).toBeInTheDocument();
    expect(screen.getByText(/Previous CBT & This CBT/i)).toBeInTheDocument();
    expect(screen.getByText(/Week 1 - JAMB Maths/i)).toBeInTheDocument();

    // Switch to Leadership Board from sidebar/bottom navigation
    const leaderboardButtons = screen.getAllByRole("button", { name: /Leaderboard/i });
    expect(leaderboardButtons.length).toBeGreaterThanOrEqual(2); // laptop sidebar + mobile bottom navbar
    fireEvent.click(leaderboardButtons[0]);

    expect(await screen.findByText("Adaeze N.")).toBeInTheDocument();
    expect(screen.getByText("Tunde B.")).toBeInTheDocument();
    expect(screen.getByText("Zainab M.")).toBeInTheDocument();
    expect(screen.getByTestId("my-pinned-rank-row")).toHaveTextContent("#7");
    expect(screen.getByTestId("my-pinned-rank-row")).toHaveTextContent("Chinedu Okafor");
  });

  test("requires agreeing to Exam Indemnity & Integrity Notice before starting CBT", async () => {
    axios.post
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            participant: { id: 20, full_name: "Indemnity Checker", phone: "08019998888" },
            attempt: null,
            already_taken_today: false,
            today_attempt: null,
            record: {
              subject_track: "jamb_maths",
              subject_label: "JAMB Mathematics",
              last_week: null,
              this_week: null,
            },
            leaderboard: { top_three: [], entries: [], my_entry: null, total_participants: 0 },
            review: [],
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            remaining_seconds: 1200,
            questions: [
              {
                id: 1,
                question_text: "What is $2 + 2$?",
                options: [
                  { key: "A", text: "3" },
                  { key: "B", text: "4" },
                ],
              },
            ],
          },
        },
      });

    render(<BootcampCbt />);

    fireEvent.click(await screen.findByRole("button", { name: /Returning Student/i }));
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. 08012345678/i), {
      target: { value: "08019998888" },
    });
    fireEvent.change(screen.getByPlaceholderText("••••"), {
      target: { value: "1234" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Continue to My Record & CBT/i }));

    fireEvent.click(await screen.findByRole("button", { name: /Start CBT Now/i }));

    // Should prompt modal first rather than calling /start immediately
    expect(axios.post).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("dialog")).toHaveTextContent(
      /Exam Integrity & Indemnity Notice/i
    );

    fireEvent.click(screen.getByRole("button", { name: /I Agree & Start/i }));

    expect(await screen.findByText(/Question 1 of 1/i)).toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledTimes(2);
    expect(axios.post).toHaveBeenLastCalledWith(
      expect.stringContaining("/api/public/bootcamp/cbt/test-cbt-token/start"),
      expect.any(Object),
      expect.any(Object)
    );
  });

  test("shows invalid link message when token lookup fails", async () => {
    axios.get.mockRejectedValueOnce({
      response: { data: { message: "This CBT link is invalid or no longer exists." } },
    });

    render(<BootcampCbt />);

    expect(await screen.findByText(/Invalid CBT Link/i)).toBeInTheDocument();
    expect(screen.getByText(/This CBT link is invalid or no longer exists/i)).toBeInTheDocument();
  });

  test("blocks starting another CBT on the same day when already_taken_today is true", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          participant: { id: 12, full_name: "Komo Somo", phone: "08011112222" },
          attempt: null,
          already_taken_today: true,
          today_attempt: {
            cbt_id: 4,
            title: "Morning Session - JAMB Use of English",
            score: 18,
            total_questions: 20,
          },
          record: {
            subject_track: "jamb_maths",
            subject_label: "JAMB Mathematics",
            last_week: null,
            this_week: null,
          },
          leaderboard: { top_three: [], my_entry: null, total_participants: 0 },
          review: [],
        },
      },
    });

    render(<BootcampCbt />);

    fireEvent.click(await screen.findByRole("button", { name: /Returning Student/i }));
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. 08012345678/i), {
      target: { value: "08011112222" },
    });
    fireEvent.change(screen.getByPlaceholderText("••••"), {
      target: { value: "1234" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Continue to My Record & CBT/i }));

    expect(await screen.findByText(/Already Taken Today/i)).toBeInTheDocument();
    expect(
      screen.getByText(/already taken and submitted an exam today/i)
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Start CBT Now/i })).not.toBeInTheDocument();
  });

  test("renders LaTeX math via KaTeX in active CBT questions and answer review", async () => {
    axios.post.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          participant: { id: 15, full_name: "Math Tester", phone: "08015556666" },
          attempt: {
            id: 99,
            score: 0,
            total_questions: 2,
            time_taken_seconds: 45,
            answer_breakdown: { correct: 0, wrong: 1, skipped: 1 },
            is_completed: true,
          },
          already_taken_today: true,
          today_attempt: { cbt_id: 5, title: "Week 2 - JAMB Mathematics", score: 0, total_questions: 2 },
          record: {
            subject_track: "jamb_maths",
            subject_label: "JAMB Mathematics",
            last_week: null,
            this_week: { title: "Week 2 - JAMB Mathematics", score: 0, total_questions: 2, time_taken_seconds: 45 },
          },
          leaderboard: { top_three: [], my_entry: null, total_participants: 1 },
          review: [
            {
              id: 1,
              number: 1,
              question_text: "Find the value of $x$ if $\\frac{7}{12} = \\frac{x}{60}$",
              selected_option: "C",
              correct_option: "A",
              is_correct: false,
              explanation: "Cross-multiply: $12 \\times x = 7 \\times 60$, so $x = 35$.",
            },
            {
              id: 2,
              number: 2,
              question_text: "A skipped example",
              selected_option: null,
              correct_option: "B",
              is_correct: false,
            },
          ],
        },
      },
    });

    const { container } = render(<BootcampCbt />);

    fireEvent.click(await screen.findByRole("button", { name: /Returning Student/i }));
    fireEvent.change(screen.getByPlaceholderText(/e\.g\. 08012345678/i), {
      target: { value: "08015556666" },
    });
    fireEvent.change(screen.getByPlaceholderText("••••"), {
      target: { value: "1234" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Continue to My Record & CBT/i }));

    const breakdown = await screen.findByRole("region", { name: /Your answer breakdown/i });
    expect(breakdown).toHaveTextContent("2 total questions");
    expect(breakdown).toHaveTextContent(/Correct\s*0/i);
    expect(breakdown).toHaveTextContent(/Wrong\s*1/i);
    expect(breakdown).toHaveTextContent(/Skipped\s*1/i);

    fireEvent.click(await screen.findByRole("button", { name: /Review My Answers/i }));

    expect(await screen.findByText(/Find the value of/i)).toBeInTheDocument();
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    expect(container.querySelectorAll(".katex").length).toBeGreaterThanOrEqual(4);
    // eslint-disable-next-line testing-library/no-container, testing-library/no-node-access
    expect(container.querySelectorAll(".katex-html .mfrac").length).toBe(2);
    expect(container.textContent).not.toContain("$");
  });
});
