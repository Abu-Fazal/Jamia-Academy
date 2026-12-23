import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("../CertificatePreview", () => ({
  CertificatePreview: ({ fullName, courseName }) => (
    <div data-testid="certificate-preview">
      {fullName} - {courseName}
    </div>
  ),
  CertificateActions: () => (
    <div data-testid="certificate-actions">
      <button type="button">Download Certificate</button>
      <button type="button">Print Certificate</button>
      <a href="/certificate">Check Another Certificate</a>
    </div>
  ),
}));

import { SuccessPage } from "./SuccessPage";

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function renderSuccessPage(initialEntry) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/certificate/success" element={<SuccessPage />} />
        <Route path="/certificate" element={<div>Certificate form</div>} />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SuccessPage", () => {
  it("rehydrates the certificate from the server using the certificateNo query", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        success: true,
        data: {
          certificate: {
            certificateNo: "JA/2026/001",
            fullName: "Saqib Tauqueer",
            courseName: "Advanced Excel",
            status: "issued",
          },
        },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    renderSuccessPage("/certificate/success?certificateNo=JA%2F2026%2F001");

    await waitFor(() => {
      expect(screen.getByTestId("certificate-preview")).toHaveTextContent(
        "Saqib Tauqueer - Advanced Excel"
      );
    });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(
        /\/api\/v1\/certificates\/number\/JA%2F2026%2F001$/
      ),
      expect.objectContaining({ method: "GET" })
    );
    expect(
      screen.getByRole("button", { name: /download certificate/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /print certificate/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /check another certificate/i })
    ).toHaveAttribute("href", "/certificate");
  });

  it("shows a clear not-found state with a check-another action", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          success: false,
          message: "Certificate not found for this certificate number.",
        },
        404
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    renderSuccessPage("/certificate/success?certificateNo=JA%2FMISSING");

    await waitFor(() => {
      expect(screen.getByText("No Issued Certificate Found")).toBeInTheDocument();
    });
    expect(
      screen.getByText("Certificate not found for this certificate number.")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /check another certificate/i })
    ).toHaveAttribute("href", "/certificate");
  });

  it("shows an error state and retries the lookup", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValueOnce(
        jsonResponse({
          success: true,
          data: {
            certificate: {
              certificateNo: "JA/2026/001",
              fullName: "Saqib Tauqueer",
              courseName: "Advanced Excel",
              status: "issued",
            },
          },
        })
      );
    vi.stubGlobal("fetch", fetchMock);

    renderSuccessPage("/certificate/success?certificateNo=JA%2F2026%2F001");

    await waitFor(() => {
      expect(screen.getByText("Unable To Verify")).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole("button", { name: /retry verification/i })
    );

    await waitFor(() => {
      expect(screen.getByTestId("certificate-preview")).toHaveTextContent(
        "Saqib Tauqueer - Advanced Excel"
      );
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
