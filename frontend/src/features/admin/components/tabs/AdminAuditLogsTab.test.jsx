import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { AdminAuditLogsTab } from "./AdminAuditLogsTab";

function createResource(overrides = {}) {
  return {
    items: [],
    pagination: null,
    total: 0,
    isLoading: false,
    error: "",
    searchInput: "",
    setSearchInput: vi.fn(),
    reload: vi.fn(),
    setPage: vi.fn(),
    ...overrides,
  };
}

describe("AdminAuditLogsTab", () => {
  it("renders audit log entries with actor, metadata, and change details", () => {
    const resource = createResource({
      total: 1,
      items: [
        {
          id: "log-1",
          admin: "jamia-admin",
          adminRole: "admin",
          action: "CERTIFICATE_REVOKED",
          entityType: "certificate",
          entityId: "cert-1",
          before: { status: "issued" },
          after: { status: "revoked", reason: "Duplicate issue" },
          ipAddress: "127.0.0.1",
          userAgent: "Vitest Browser",
          createdAt: "2026-01-02T10:30:00.000Z",
        },
      ],
    });

    render(<AdminAuditLogsTab resource={resource} />);

    expect(screen.getByRole("heading", { name: "Audit Logs" })).toBeInTheDocument();
    expect(screen.getByText("CERTIFICATE_REVOKED")).toBeInTheDocument();
    expect(screen.getByText("certificate · cert-1")).toBeInTheDocument();
    expect(screen.getByText(/jamia-admin \(admin\)/)).toBeInTheDocument();
    expect(screen.getByText("127.0.0.1")).toBeInTheDocument();
    expect(screen.getByText("Vitest Browser")).toBeInTheDocument();
    expect(screen.getByText("View before and after values")).toBeInTheDocument();
    expect(screen.getByText(/"reason": "Duplicate issue"/)).toBeInTheDocument();
  });

  it("wires search input, refresh, and pagination actions", () => {
    const resource = createResource({
      total: 12,
      pagination: {
        page: 1,
        totalPages: 2,
        total: 12,
        hasNextPage: true,
        hasPreviousPage: false,
      },
    });
    render(<AdminAuditLogsTab resource={resource} />);

    fireEvent.change(
      screen.getByRole("searchbox", { name: /search audit logs/i }),
      { target: { value: "revoke" } }
    );
    expect(resource.setSearchInput).toHaveBeenCalledWith("revoke");

    fireEvent.click(screen.getByRole("button", { name: /refresh/i }));
    expect(resource.reload).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    expect(resource.setPage).toHaveBeenCalledWith(2);
    expect(screen.getByRole("button", { name: /previous/i })).toBeDisabled();
  });

  it("shows empty and loading states clearly", () => {
    const empty = createResource();
    const { rerender } = render(<AdminAuditLogsTab resource={empty} />);
    expect(
      screen.getByText("No administrative actions have been recorded yet.")
    ).toBeInTheDocument();

    rerender(
      <AdminAuditLogsTab
        resource={createResource({ searchInput: "revoke" })}
      />
    );
    expect(
      screen.getByText("No audit logs matched this search.")
    ).toBeInTheDocument();

    rerender(
      <AdminAuditLogsTab resource={createResource({ isLoading: true })} />
    );
    expect(
      screen.queryByText("No administrative actions have been recorded yet.")
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /refresh/i })).toBeDisabled();
  });
});
