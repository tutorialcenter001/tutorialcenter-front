import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import AdminPaymentHelp from "./AdminPaymentHelp.jsx";

jest.mock(
  "react-router-dom",
  () => ({
    Link: ({ to, children, ...props }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
  }),
  { virtual: true }
);

jest.mock("../../../components/private/staffs/DashboardLayout.jsx", () => ({
  __esModule: true,
  default: ({ pagetitle, backPath, backLabel, children }) => (
    <div
      data-testid="staff-dashboard-layout"
      data-pagetitle={pagetitle}
      data-backpath={backPath}
      data-backlabel={backLabel}
    >
      {children}
    </div>
  ),
}));

describe("AdminPaymentHelp", () => {
  test("renders Admin Payment Help heading, link to payments, and bank transfer review guide", () => {
    render(<AdminPaymentHelp />);

    const layout = screen.getByTestId("staff-dashboard-layout");
    expect(layout).toHaveAttribute("data-pagetitle", "Admin Payment Help");
    expect(layout).toHaveAttribute("data-backpath", "/staffs/help");

    expect(
      screen.getByRole("heading", { level: 1, name: /Admin Payment Help/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: /Bank Transfer Reviews/i })
    ).toBeInTheDocument();

    const paymentsLink = screen.getByRole("link", { name: /Open Payments/i });
    expect(paymentsLink).toHaveAttribute("href", "/staffs/payments");

    expect(
      screen.getByText("Help: How bank transfer reviews work")
    ).toBeInTheDocument();
  });

  test("renders the 3-step transfer flow diagram and status glossary", () => {
    render(<AdminPaymentHelp />);

    expect(screen.getByText("From reference to approval")).toBeInTheDocument();
    expect(screen.getByText("1 · Initiated")).toBeInTheDocument();
    expect(screen.getByText("2 · Awaiting confirmation")).toBeInTheDocument();
    expect(screen.getByText("3 · Approved")).toBeInTheDocument();

    expect(screen.getByText("Initiated")).toBeInTheDocument();
    expect(screen.getByText("Awaiting confirmation")).toBeInTheDocument();
    expect(screen.getByText("Approved")).toBeInTheDocument();
    expect(screen.getByText("Rejected")).toBeInTheDocument();
    expect(screen.getByText("Cancelled / refunded")).toBeInTheDocument();
  });

  test("renders approval instructions and JAMB vs WAEC verification example", () => {
    render(<AdminPaymentHelp />);

    expect(
      screen.getByText("How to approve a verified transfer")
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Example: One student, two courses, one confirmed credit"
      )
    ).toBeInTheDocument();
    expect(
      screen.getByText("JAMB · Bank credit matched")
    ).toBeInTheDocument();
    expect(
      screen.getByText("WAEC · No matching credit")
    ).toBeInTheDocument();
  });
});
