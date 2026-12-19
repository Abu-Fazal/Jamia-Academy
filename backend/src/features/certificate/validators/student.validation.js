import { z } from "zod";
import { NAME_PATTERN } from "../certificate.constants.js";
import { normalizeDisplayText } from "../utils/normalize-student-data.js";
import { validatePayload } from "./validation.utils.js";

function createStudentNameSchema(label) {
  return z
    .string({
      required_error: `${label} is required`,
      invalid_type_error: `Invalid ${label.toLowerCase()}`,
    })
    .transform(normalizeDisplayText)
    .refine(
      (value) => value.length >= 2 && value.length <= 60,
      `${label} must be 2 to 60 characters`
    )
    .refine((value) => NAME_PATTERN.test(value), `Enter a valid ${label.toLowerCase()}`);
}

const fullNameSchema = createStudentNameSchema("Full name");
const fatherNameSchema = createStudentNameSchema("Father's name");

export const createStudentSchema = z
  .object({
    fullName: fullNameSchema,
    fatherName: fatherNameSchema,
  })
  .strict();

export const updateStudentSchema = z
  .object({
    fullName: fullNameSchema.optional(),
    fatherName: fatherNameSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one student field is required",
    path: ["body"],
  });

export function validateCreateStudentInput(payload) {
  return validatePayload(createStudentSchema, payload);
}

export function validateUpdateStudentInput(payload) {
  return validatePayload(updateStudentSchema, payload);
}
