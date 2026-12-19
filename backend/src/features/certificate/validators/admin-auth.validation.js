import { z } from "zod";
import { MAX_ADMIN_PASSWORD_LENGTH } from "../../../shared/constants/auth.constants.js";
import { validatePayload } from "./validation.utils.js";

const loginSchema = z
  .object({
    username: z
      .string({
        required_error: "Username is required",
        invalid_type_error: "Invalid username",
      })
      .trim()
      .min(1, "Username is required")
      .max(80, "Username is too long"),
    password: z
      .string({
        required_error: "Password is required",
        invalid_type_error: "Invalid password",
      })
      .min(1, "Password is required")
      .max(MAX_ADMIN_PASSWORD_LENGTH, "Password is too long"),
  })
  .strict();

export function validateAdminLoginInput(payload) {
  return validatePayload(loginSchema, payload);
}
