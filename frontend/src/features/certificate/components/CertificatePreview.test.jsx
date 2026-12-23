import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

vi.mock("../utils/certificateTemplate", () => ({
  CERTIFICATE_WIDTH: 841.9,
  CERTIFICATE_HEIGHT: 595.3,
  buildCertificateSvg: vi.fn(async () =>
    '<svg data-testid="certificate-svg" xmlns="http://www.w3.org/2000/svg"></svg>'
  ),
}));
vi.mock("../utils/certificateExport", () => ({
  printCertificate: vi.fn(async () => ({ printed: true })),
}));
vi.mock("./DownloadCertificateModal", () => ({
  DownloadCertificateModal: ({ open }) =>
    open ? <div data-testid="download-modal">Download options</div> : null,
}));

import { CertificateActions, CertificatePreview } from "./CertificatePreview";
import { printCertificate } from "../utils/certificateExport";

function renderWithRouter(ui) {
  return render(<MemoryRouter>{ui}</MemoryRouter>);
}

describe("CertificatePreview", () => {
  beforeEach(() => {
    printCertificate.mockResolvedValue({ printed: true });
  });

  it("renders the generated certificate svg", async () => {
    const { container } = render(
      <CertificatePreview
        fullName="Saqib Tauqueer"
        courseName="Advanced Excel"
        certificate={{ status: "issued", certificateNo: "JA/1" }}
      />
    );

    await waitFor(() => {
      expect(container.querySelector('[data-testid="certificate-svg"]')).toBeInTheDocument();
    });
  });
});

describe("CertificateActions", () => {
  it("allows download, print, and checking another certificate when issued", async () => {
    const user = userEvent.setup();
    renderWithRouter(
      <CertificateActions
        fullName="Saqib Tauqueer"
        courseName="Advanced Excel"
        certificate={{ status: "issued" }}
      />
    );

    const downloadButton = screen.getByRole("button", {
      name: /download certificate/i,
    });
    const printButton = screen.getByRole("button", {
      name: /print certificate/i,
    });
    const anotherLink = screen.getByRole("link", {
      name: /check another certificate/i,
    });

    expect(downloadButton).toBeEnabled();
    expect(printButton).toBeEnabled();
    expect(anotherLink).toHaveAttribute("href", "/certificate");

    await user.click(printButton);
    expect(printCertificate).toHaveBeenCalledTimes(1);

    await user.click(downloadButton);
    expect(screen.getByTestId("download-modal")).toBeInTheDocument();
  });

  it("blocks download and print for revoked certificates", async () => {
    const user = userEvent.setup();
    renderWithRouter(
      <CertificateActions
        fullName="Saqib Tauqueer"
        courseName="Advanced Excel"
        certificate={{ status: "revoked" }}
      />
    );

    expect(
      screen.getByText(/this certificate has been revoked and is not valid/i)
    ).toBeInTheDocument();

    const downloadButton = screen.getByRole("button", {
      name: /download certificate/i,
    });
    const printButton = screen.getByRole("button", {
      name: /print certificate/i,
    });

    expect(downloadButton).toBeDisabled();
    expect(printButton).toBeDisabled();
    expect(
      screen.getByRole("link", { name: /check another certificate/i })
    ).toHaveAttribute("href", "/certificate");

    await user.click(downloadButton);
    await user.click(printButton);
    expect(printCertificate).not.toHaveBeenCalled();
    expect(screen.queryByTestId("download-modal")).not.toBeInTheDocument();
  });
});
