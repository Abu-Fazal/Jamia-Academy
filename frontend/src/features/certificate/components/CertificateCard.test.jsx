import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { CertificateCard } from "./CertificateCard";

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

function LocationProbe() {
  const location = useLocation();
  return (
    <div data-testid="success-route">
      {location.pathname}
      {location.search}
    </div>
  );
}

function renderCertificateCard() {
  return render(
    <MemoryRouter initialEntries={["/certificate"]}>
      <Routes>
        <Route path="/certificate" element={<CertificateCard />} />
        <Route path="/certificate/success" element={<LocationProbe />} />
        <Route path="/certificate/not-found" element={<div>Not found route</div>} />
        <Route path="/certificate/error" element={<div>Error route</div>} />
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CertificateCard", () => {
  it("validates required fields before calling the verify endpoint", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({ success: true, data: { courses: [] } })
    );
    vi.stubGlobal("fetch", fetchMock);

    renderCertificateCard();

    const form = screen
      .getByRole("button", { name: /check certificate/i })
      .closest("form");
    fireEvent.submit(form);

    expect(await screen.findByText("Full name is required")).toBeInTheDocument();
    expect(screen.getByText("Father's name is required")).toBeInTheDocument();
    expect(screen.getByText("Course name is required")).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).endsWith("/api/v1/certificates/verify")
      )
    ).toBe(false);
  });

  it("normalizes the payload and navigates to the server-backed success URL", async () => {
    const fetchMock = vi.fn(async (url) => {
      if (String(url).endsWith("/api/v1/certificates/courses")) {
        return jsonResponse({ success: true, data: { courses: [] } });
      }
      if (String(url).endsWith("/api/v1/certificates/verify")) {
        return jsonResponse({
          success: true,
          message: "Certificate verified successfully",
          data: {
            fullName: "SAQIB TAUQUEER",
            courseName: "ADVANCED EXCEL & DATA ANALYSIS",
            certificate: {
              certificateNo: "JA/2026/001",
              status: "issued",
            },
          },
        });
      }
      throw new Error(`Unexpected fetch ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    const { container } = renderCertificateCard();

    fireEvent.change(container.querySelector('input[name="fullName"]'), {
      target: { name: "fullName", value: "  saqib   tauqueer " },
    });
    fireEvent.change(container.querySelector('input[name="fatherName"]'), {
      target: { name: "fatherName", value: " mohd   tauqueer " },
    });

    const courseInput = container.querySelector('input[name="courseName"]');
    fireEvent.click(courseInput);
    const option = await screen.findByRole("option", {
      name: "ADVANCED EXCEL & DATA ANALYSIS",
    });
    fireEvent.click(option);

    await waitFor(() => {
      expect(courseInput).toHaveValue("ADVANCED EXCEL & DATA ANALYSIS");
    });

    fireEvent.click(
      screen.getByRole("button", { name: /check certificate/i })
    );

    await waitFor(() => {
      expect(screen.getByTestId("success-route")).toHaveTextContent(
        "/certificate/success?certificateNo=JA%2F2026%2F001"
      );
    });

    const verifyCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/api/v1/certificates/verify")
    );
    expect(verifyCall).toBeTruthy();
    expect(JSON.parse(verifyCall[1].body)).toEqual({
      fullName: "SAQIB TAUQUEER",
      fatherName: "MOHD TAUQUEER",
      courseName: "ADVANCED EXCEL & DATA ANALYSIS",
    });
  });
});
