import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import AdminHelp from "./AdminHelp.jsx";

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
  default: ({ pagetitle, children }) => (
    <div data-testid="staff-dashboard-layout" data-pagetitle={pagetitle}>
      {children}
    </div>
  ),
}));

describe("AdminHelp Hub", () => {
  test("renders Admin Help hub linking to Student Management System and Admin Payment Help", () => {
    render(<AdminHelp />);

    const layout = screen.getByTestId("staff-dashboard-layout");
    expect(layout).toHaveAttribute("data-pagetitle", "Admin Help");

    expect(
      screen.getByRole("heading", { level: 1, name: /Admin Operations Help Center/i })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("heading", { level: 3, name: /Student Management System/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open Student Management Guide/i })
    ).toHaveAttribute("href", "/staffs/help/student-management");

    expect(
      screen.getByRole("heading", { level: 3, name: /Admin Payment Help/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open Payment Guide/i })
    ).toHaveAttribute("href", "/staffs/help/payments");
  });

  test("shows planned upcoming guides as disabled Soon cards", () => {
    render(<AdminHelp />);

    expect(screen.getByText("Courses & Curriculum")).toBeInTheDocument();
    expect(screen.getByText("Exams & Past Questions")).toBeInTheDocument();
    expect(screen.getAllByText("Soon").length).toBeGreaterThanOrEqual(2);
  });
});
