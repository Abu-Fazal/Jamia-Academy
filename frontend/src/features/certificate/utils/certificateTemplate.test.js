import { describe, expect, it } from "vitest";
import { buildCertificateSvg } from "./certificateTemplate";

describe("certificate template", () => {
  it("adds the revoked watermark and banner for revoked certificates", async () => {
    const svg = await buildCertificateSvg({
      fullName: "Saqib Tauqueer",
      courseName: "Advanced Excel",
      certificate: {
        certificateNo: "JA/2026/001",
        status: "revoked",
        revokedAt: "2026-01-02T00:00:00.000Z",
      },
      embedAssets: false,
      idPrefix: "test-revoked",
    });

    expect(svg).toContain('aria-label="Revoked certificate watermark"');
    expect(svg).toContain("REVOKED CERTIFICATE - NOT VALID FOR VERIFICATION");
    expect(svg).toContain("This certificate was revoked");
    expect(svg).toContain("It is not valid for verification.");
  });

  it("does not add revoked markers for issued certificates", async () => {
    const svg = await buildCertificateSvg({
      fullName: "Saqib Tauqueer",
      courseName: "Advanced Excel",
      certificate: {
        certificateNo: "JA/2026/002",
        status: "issued",
      },
      embedAssets: false,
      idPrefix: "test-issued",
    });

    expect(svg).not.toContain("Revoked certificate watermark");
    expect(svg).not.toContain("NOT VALID FOR VERIFICATION");
  });

  it("escapes HTML in student and course text", async () => {
    const svg = await buildCertificateSvg({
      fullName: "<script>alert(1)</script>",
      courseName: "Course <b>bold</b>",
      certificate: {
        certificateNo: "JA/2026/003",
        status: "issued",
      },
      embedAssets: false,
      idPrefix: "test-escape",
    });

    expect(svg).not.toContain("<script>");
    expect(svg).not.toContain("<b>bold</b>");
    expect(svg).toContain("&lt;script&gt;");
  });
});
