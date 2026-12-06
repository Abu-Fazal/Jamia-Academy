import { z } from "zod";
import { COURSE_PATTERN, NAME_PATTERN, PHONE_PATTERN } from "./certificate.constants.js";
import { normalizeDisplayText, normalizePhone } from "./utils/normalize-student-data.js";

function hasDangerousKeys(obj) {
  if (!obj || typeof obj !== "object") {
    return false;
  }
  return Object.keys(obj).some((key) => key.startsWith("$") || key.includes("."));
}

export const verifyCertificateSchema = z
  .object({
    fullName: z
      .string({ required_error: "Full name is required", invalid_type_error: "Invalid full name" })
      .transform(normalizeDisplayText)
      .refine((val) => val.length > 0, "Full name is required")
      .refine((val) => NAME_PATTERN.test(val), "Enter a valid full name"),
    fatherName: z
      .string({
        required_error: "Father's name is required",
        invalid_type_error: "Invalid father's name",
      })
      .transform(normalizeDisplayText)
      .refine((val) => val.length > 0, "Father's name is required")
      .refine((val) => NAME_PATTERN.test(val), "Enter a valid father's name"),
    courseName: z
      .string({
        required_error: "Course name is required",
        invalid_type_error: "Invalid course name",
      })
      .transform(normalizeDisplayText)
      .refine((val) => val.length > 0, "Course name is required")
      .refine((val) => COURSE_PATTERN.test(val), "Enter a valid course name"),
    phone: z
      .union([z.string(), z.null(), z.undefined()])
      .transform((val) => (val == null ? "" : normalizePhone(val)))
      .refine((val) => val === "" || PHONE_PATTERN.test(val), "Enter a valid 10-digit phone number")
      .optional()
      .default(""),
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
