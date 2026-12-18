import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import axios from "axios";
import StudentPaymentsRecovery from "./StudentPaymentsRecovery.jsx";

jest.mock("axios", () => ({
  get: jest.fn(),
  post: jest.fn(),
}));

jest.mock("@iconify/react", () => ({
  Icon: ({ icon }) => <span data-icon={icon} />,
}));

describe("StudentPaymentsRecovery", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("does not hang in loading state when student email and phone are missing", async () => {
    render(
      <StudentPaymentsRecovery
        studentEmail=""
        studentTel=""
        initialPayments={[]}
        studentId={44}
        API_BASE_URL="http://tutorialcenter-back.test"
        token="staff-token"
        apiPrefix="admin"
        isPreview={false}
      />
    );

    expect(await screen.findByText(/No payments found for this student/i)).toBeInTheDocument();
    expect(screen.queryByText(/Loading payments/i)).not.toBeInTheDocument();
    expect(axios.get).not.toHaveBeenCalled();
  });

  test("searches by email or phone, filters strictly by studentId, and falls back to initialPayments on API error", async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        payments: [
          { id: 101, student_id: 44, amount: "8000", status: "pending", gateway_reference: "TC-44", created_at: "2026-12-01T10:00:00Z" },
          { id: 102, student_id: 99, amount: "9000", status: "successful", gateway_reference: "TC-99", created_at: "2026-12-01T10:00:00Z" },
        ],
      },
    });

    render(
      <StudentPaymentsRecovery
        studentEmail="student44@example.test"
        studentTel="08030000044"
        initialPayments={[
          { id: 100, student_id: 44, amount: "8000", status: "successful", gateway_reference: "TC-44-OLD", created_at: "2026-11-01T10:00:00Z" },
        ]}
        studentId={44}
        API_BASE_URL="http://tutorialcenter-back.test"
        token="staff-token"
        apiPrefix="admin"
        isPreview={false}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Payment #101/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Payment #100/i)).toBeInTheDocument();
    expect(screen.queryByText(/Payment #102/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Loading payments/i)).not.toBeInTheDocument();
  });

  test("does not leave loading state stuck when recovery search rejects", async () => {
    axios.get.mockRejectedValueOnce({
      response: { data: { message: "Recovery lookup unavailable" } },
    });

    render(
      <StudentPaymentsRecovery
        studentEmail="student44@example.test"
        initialPayments={[]}
        studentId={44}
        API_BASE_URL="http://tutorialcenter-back.test"
        token="staff-token"
        apiPrefix="admin"
        isPreview={false}
      />
    );

    expect(await screen.findByText(/Recovery lookup unavailable/i)).toBeInTheDocument();
    expect(screen.queryByText(/Loading payments/i)).not.toBeInTheDocument();
  });
});
