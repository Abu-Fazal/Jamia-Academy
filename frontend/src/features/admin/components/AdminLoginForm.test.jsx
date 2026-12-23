import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../utils/adminApi", () => ({
  getAdminAuthConfig: vi.fn(),
}));

import { AdminLoginForm } from "./AdminLoginForm";
import { getAdminAuthConfig } from "../utils/adminApi";

describe("AdminLoginForm", () => {
  it("shows the authenticator field and submits the code when TOTP is required", async () => {
    getAdminAuthConfig.mockResolvedValue({ totpRequired: true });
    const onSubmit = vi.fn(async () => {});
    const user = userEvent.setup();

    render(<AdminLoginForm onSubmit={onSubmit} />);

    const totpInput = await screen.findByPlaceholderText("6-digit code");
    await user.type(screen.getByPlaceholderText("Admin username"), "admin");
    await user.type(screen.getByPlaceholderText("Admin password"), "secret");
    await user.type(totpInput, "123456");
    await user.click(screen.getByRole("button", { name: /^login$/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        username: "admin",
        password: "secret",
        totp: "123456",
      });
    });
  });

  it("validates the six-digit authenticator code before submitting", async () => {
    getAdminAuthConfig.mockResolvedValue({ totpRequired: true });
    const onSubmit = vi.fn();
    const user = userEvent.setup();

    render(<AdminLoginForm onSubmit={onSubmit} />);

    const totpInput = await screen.findByPlaceholderText("6-digit code");
    await user.type(screen.getByPlaceholderText("Admin username"), "admin");
    await user.type(screen.getByPlaceholderText("Admin password"), "secret");
    await user.type(totpInput, "123");
    await user.click(screen.getByRole("button", { name: /^login$/i }));

    expect(
      await screen.findByText(
        "Enter the 6-digit code from your authenticator app."
      )
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("keeps password-only login when TOTP is not configured", async () => {
    getAdminAuthConfig.mockResolvedValue({ totpRequired: false });
    const onSubmit = vi.fn(async () => {});

    render(<AdminLoginForm onSubmit={onSubmit} />);

    await waitFor(() => {
      expect(getAdminAuthConfig).toHaveBeenCalled();
    });
    expect(screen.queryByPlaceholderText("6-digit code")).not.toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("Admin username"), {
      target: { value: " admin " },
    });
    fireEvent.change(screen.getByPlaceholderText("Admin password"), {
      target: { value: "secret" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^login$/i }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        username: "admin",
        password: "secret",
      });
    });
  });
});
