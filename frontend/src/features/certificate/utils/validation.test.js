import { describe, expect, it } from "vitest";
import {
  isCertificateFormValid,
  sanitizeCertificateFormData,
  validateCertificateField,
  validateCertificateForm,
} from "./validation";
import { VALIDATION_MESSAGES } from "../data/certificate.data";

describe("certificate validation normalization", () => {
  it("collapses repeated spaces and trims during validation", () => {
    expect(validateCertificateField("fullName", "  Saqib   Tauqueer ")).toBe("");
    expect(validateCertificateField("fatherName", " Mohammad\tTauqueer")).toBe("");
    expect(validateCertificateField("courseName", "  Advanced   Excel  ")).toBe("");
  });

  it("returns required and invalid messages exactly as before", () => {
    expect(validateCertificateField("fullName", "   ")).toBe(
      VALIDATION_MESSAGES.fullName.required
    );
    expect(validateCertificateField("fatherName", "")).toBe(
      VALIDATION_MESSAGES.fatherName.required
    );
    expect(validateCertificateField("courseName", " ")).toBe(
      VALIDATION_MESSAGES.courseName.required
    );
    expect(validateCertificateField("fullName", "123")).toBe(
      VALIDATION_MESSAGES.fullName.invalid
    );
    expect(validateCertificateField("fatherName", "A@")).toBe(
      VALIDATION_MESSAGES.fatherName.invalid
    );
    expect(validateCertificateField("courseName", "!")).toBe(
      VALIDATION_MESSAGES.courseName.invalid
    );
    expect(validateCertificateField("unknownField", "anything")).toBe("");
  });

  it("reports only invalid fields from a full form", () => {
    const errors = validateCertificateForm({
      fullName: "Saqib Tauqueer",
      fatherName: "",
      courseName: "Advanced Excel",
    });

    expect(errors).toEqual({
      fatherName: VALIDATION_MESSAGES.fatherName.required,
    });
    expect(isCertificateFormValid(errors)).toBe(false);
    expect(isCertificateFormValid({})).toBe(true);
  });

  it("sanitizes form data to uppercase single-spaced strings and preserves non-strings", () => {
    const sanitized = sanitizeCertificateFormData({
      fullName: "  saqib   tauqueer ",
      fatherName: " mohammad\t tauqueer ",
      courseName: " advanced   excel  ",
      count: 5,
    });

    expect(sanitized).toEqual({
      fullName: "SAQIB TAUQUEER",
      fatherName: "MOHAMMAD TAUQUEER",
      courseName: "ADVANCED EXCEL",
      count: 5,
    });
  });
});
