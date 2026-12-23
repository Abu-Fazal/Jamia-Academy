import { z } from "zod";
import { MAX_ADMIN_PASSWORD_LENGTH } from "../../../shared/constants/auth.constants.js";
import { typeErrorMessages, validatePayload } from "./validation.utils.js";

const loginSchema = z
  .object({
    username: z
      .string(typeErrorMessages("Username is required", "Invalid username"))
      .trim()
      .min(1, "Username is required")
      .max(80, "Username is too long"),
    password: z
      .string(typeErrorMessages("Password is required", "Invalid password"))
      .min(1, "Password is required")
      .max(MAX_ADMIN_PASSWORD_LENGTH, "Password is too long"),
    totp: z.preprocess(
      (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
      z
        .string(typeErrorMessages("Authenticator code is required", "Invalid authenticator code"))
        .trim()
        .regex(/^\d{6}$/, "Authenticator code must be 6 digits")
        .optional()
    ),
  })
  .strict();

export function validateAdminLoginInput(payload) {
  return validatePayload(loginSchema, payload);
}
