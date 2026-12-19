import { z } from "zod";
import { GRADE_PATTERN, VERIFY_TOKEN_PATTERN } from "../certificate.constants.js";
import { normalizeUpperText } from "../utils/normalize-certificate-data.js";
import { normalizeDisplayText } from "../utils/normalize-student-data.js";
import { dateOnlySchema, objectIdSchema, validatePayload } from "./validation.utils.js";

const gradeSchema = z
  .string({
    required_error: "Grade is required",
    invalid_type_error: "Invalid grade",
  })
  .transform(normalizeUpperText)
  .refine((value) => GRADE_PATTERN.test(value), "Enter a valid grade");

const revocationReasonSchema = z
  .string({ invalid_type_error: "Invalid revocation reason" })
  .transform(normalizeDisplayText)
  .refine(
    (value) => value.length >= 3 && value.length <= 300,
    "Revocation reason must be 3 to 300 characters"
  );

const verifyTokenSchema = z
  .string({
    required_error: "Certificate token is required",
    invalid_type_error: "Invalid certificate token",
  })
  .trim()
  .regex(VERIFY_TOKEN_PATTERN, "Invalid certificate token");

export const issueCertificateSchema = z
  .object({
    studentId: objectIdSchema,
    courseId: objectIdSchema,
    courseStartDate: dateOnlySchema,
    issueDate: dateOnlySchema.optional(),
    grade: gradeSchema,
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
