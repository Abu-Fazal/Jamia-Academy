import { z } from "zod";
import {
  DEFAULT_CERTIFICATE_GRADE,
  GRADE_PATTERN,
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
