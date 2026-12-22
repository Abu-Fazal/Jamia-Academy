import { z } from "zod";
import {
  CERTIFICATE_NO_PATTERN,
  COURSE_PATTERN,
  DEFAULT_CERTIFICATE_GRADE,
  GRADE_PATTERN,
  NAME_PATTERN,
  VERIFY_TOKEN_PATTERN,
} from "../certificate.constants.js";
import { normalizeUpperText } from "../utils/normalize-certificate-data.js";
import { normalizeDisplayText } from "../utils/normalize-student-data.js";
import {
  dateOnlySchema,
  objectIdSchema,
  typeErrorMessages,
  validatePayload,
} from "./validation.utils.js";

function hasDangerousKeys(obj) {
  if (!obj || typeof obj !== "object") {
    return false;
  }
  return Object.keys(obj).some((key) => key.startsWith("$") || key.includes("."));
}

export const verifyCertificateSchema = z
  .object({
    fullName: z
      .string(typeErrorMessages("Full name is required", "Invalid full name"))
      .transform(normalizeDisplayText)
      .refine((val) => val.length > 0, "Full name is required")
      .refine((val) => NAME_PATTERN.test(val), "Enter a valid full name"),
    fatherName: z
      .string(typeErrorMessages("Father's name is required", "Invalid father's name"))
      .transform(normalizeDisplayText)
      .refine((val) => val.length > 0, "Father's name is required")
      .refine((val) => NAME_PATTERN.test(val), "Enter a valid father's name"),
    courseName: z
      .string(typeErrorMessages("Course name is required", "Invalid course name"))
      .transform(normalizeDisplayText)
      .refine((val) => val.length > 0, "Course name is required")
      .refine((val) => COURSE_PATTERN.test(val), "Enter a valid course name"),
  })
  .strict();

export function validateVerifyCertificateInput(payload) {
  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    hasDangerousKeys(payload)
  ) {
    throw new z.ZodError([
      {
        code: z.ZodIssueCode.custom,
        path: ["body"],
        message: "Invalid request payload",
      },
    ]);
  }
  return verifyCertificateSchema.parse(payload);
}

const gradeSchema = z
  .string(typeErrorMessages("Grade is required", "Invalid grade"))
  .transform(normalizeUpperText)
  .refine((value) => GRADE_PATTERN.test(value), "Enter a valid grade");

const revocationReasonSchema = z
  .string({ error: "Invalid revocation reason" })
  .transform(normalizeDisplayText)
  .refine(
    (value) => value.length >= 3 && value.length <= 300,
    "Revocation reason must be 3 to 300 characters"
  );

const verifyTokenSchema = z
  .string(typeErrorMessages("Certificate token is required", "Invalid certificate token"))
  .trim()
  .regex(VERIFY_TOKEN_PATTERN, "Invalid certificate token");

const certificateNumberSchema = z
  .string(typeErrorMessages("Certificate number is required", "Invalid certificate number"))
  .trim()
  .transform(normalizeUpperText)
  .refine((value) => CERTIFICATE_NO_PATTERN.test(value), "Invalid certificate number");

export const issueCertificateSchema = z
  .object({
    studentId: objectIdSchema,
    courseId: objectIdSchema,
    courseStartDate: dateOnlySchema,
    issueDate: dateOnlySchema.optional(),
    grade: gradeSchema.optional().default(DEFAULT_CERTIFICATE_GRADE),
  })
  .strict();

export const revokeCertificateSchema = z
  .object({
    reason: revocationReasonSchema.optional(),
  })
  .strict();

export const certificateTokenSchema = verifyTokenSchema;

export function validateIssueCertificateInput(payload) {
  return validatePayload(issueCertificateSchema, payload);
}

export function validateRevokeCertificateInput(payload = {}) {
  return validatePayload(revokeCertificateSchema, payload);
}

export function validateCertificateToken(token) {
  return verifyTokenSchema.parse(token);
}

export function validateCertificateNumber(certificateNo) {
  return certificateNumberSchema.parse(certificateNo);
}
