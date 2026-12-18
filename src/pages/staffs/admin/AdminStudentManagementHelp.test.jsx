import { fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import AdminStudentManagementHelp from "./AdminStudentManagementHelp.jsx";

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

describe("AdminStudentManagementHelp", () => {
  test("renders Student Management System heading, subpage links, and workflow overview", () => {
    render(<AdminStudentManagementHelp />);

    const layout = screen.getByTestId("staff-dashboard-layout");
    expect(layout).toHaveAttribute("data-pagetitle", "Student Management System");
    expect(layout).toHaveAttribute("data-backpath", "/staffs/help");

    expect(
      screen.getByRole("heading", { level: 1, name: /Student Management System/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Open Manage Students/i })
    ).toHaveAttribute("href", "/staffs/manage-students");
    expect(
      screen.getByRole("link", { name: /Open Create \/ Recover/i })
    ).toHaveAttribute("href", "/staffs/create-student");

    expect(screen.getByText("How the Student Management subpages connect")).toBeInTheDocument();
    expect(screen.getByText("What Each Subpage Does")).toBeInTheDocument();
  });

  test("documents key buttons across Directory, Profile Modal, and Create/Recover/Extend", () => {
    render(<AdminStudentManagementHelp />);

    expect(
      screen.getByText(/Eye Icon \(View student profile — right side of each row\/card\)/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Suspend Student \/ Restore Student/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Add Guardian -> Select Existing \/ Create New/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Match subjects to payment \/ Confirm JAMB subjects/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Reference Generators: Student \(TC-\)/i)
    ).toBeInTheDocument();
  });

  test("supports section tabs and live keyword search for buttons and error playbook", () => {
    render(<AdminStudentManagementHelp />);

    fireEvent.click(screen.getByRole("button", { name: "Error Playbook" }));
    expect(
      screen.getByRole("heading", { level: 2, name: /If an Error Is Encountered/i })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { level: 2, name: /Student Directory Controls/i })
    ).not.toBeInTheDocument();

    const searchInput = screen.getByLabelText(/Search student management guide/i);
    fireEvent.change(searchInput, { target: { value: "Linked registration payments disagree" } });

    expect(
      screen.getByText(/"Linked registration payments disagree on the subject list" \(409\)/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/"Email or phone has already been taken"/i)
    ).not.toBeInTheDocument();
  });
});
