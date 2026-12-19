import { z } from "zod";
import { CERTIFICATE_PREFIX_PATTERN, REGISTRATION_NO_PATTERN } from "../certificate.constants.js";
import { normalizeUpperText } from "../utils/normalize-certificate-data.js";
import { normalizeDisplayText } from "../utils/normalize-student-data.js";
import { validatePayload } from "./validation.utils.js";

function isValidHttpUrl(value) {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      url.username.length === 0 &&
      url.password.length === 0
    );
  } catch {
    return false;
  }
}

const registrationNoSchema = z
  .string({
    required_error: "Registration number is required",
    invalid_type_error: "Invalid registration number",
  })
  .transform(normalizeUpperText)
  .refine(
    (value) => value.length <= 40 && REGISTRATION_NO_PATTERN.test(value),
    "Enter a valid registration number"
  );

const certificatePrefixSchema = z
  .string({
    required_error: "Certificate prefix is required",
    invalid_type_error: "Invalid certificate prefix",
  })
  .transform(normalizeUpperText)
  .refine(
    (value) => CERTIFICATE_PREFIX_PATTERN.test(value),
    "Certificate prefix must be 2 to 8 letters"
  );

const verificationBaseUrlSchema = z
  .string({
    required_error: "Verification URL is required",
    invalid_type_error: "Invalid verification URL",
  })
  .transform(normalizeDisplayText)
  .refine(
    (value) => value.length > 0 && value.length <= 200,
    "Verification URL must be 1 to 200 characters"
  )
  .refine(isValidHttpUrl, "Enter a valid HTTP or HTTPS verification URL");

export const updateSettingsSchema = z
  .object({
    registrationNo: registrationNoSchema.optional(),
    certificatePrefix: certificatePrefixSchema.optional(),
    verificationBaseUrl: verificationBaseUrlSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one settings field is required",
    path: ["body"],
  });

export function validateUpdateSettingsInput(payload) {
  return validatePayload(updateSettingsSchema, payload);
}
