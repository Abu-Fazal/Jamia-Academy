import { z } from "zod";
import {
  COURSE_CODE_PATTERN,
  COURSE_DURATION_LIMITS,
  SKILLS_LIMITS,
} from "../certificate.constants.js";
import {
  normalizeUniqueStringList,
  normalizeUpperText,
} from "../utils/normalize-certificate-data.js";
import { normalizeDisplayText } from "../utils/normalize-student-data.js";
import { validatePayload } from "./validation.utils.js";

const courseNameSchema = z
  .string({
    required_error: "Course name is required",
    invalid_type_error: "Invalid course name",
  })
  .transform(normalizeUpperText)
  .refine(
    (value) => value.length >= 2 && value.length <= 120,
    "Course name must be 2 to 120 characters"
  );

const displayNameSchema = z
  .string({ invalid_type_error: "Invalid course display name" })
  .transform(normalizeDisplayText)
  .refine(
    (value) => value.length >= 2 && value.length <= 120,
    "Course display name must be 2 to 120 characters"
  );

const codeSchema = z
  .string({
    required_error: "Course code is required",
    invalid_type_error: "Invalid course code",
  })
  .transform(normalizeUpperText)
  .refine(
    (value) => COURSE_CODE_PATTERN.test(value),
    "Course code must be 2 to 12 uppercase letters or digits"
  );

const durationMonthsSchema = z
  .number({
    required_error: "Course duration is required",
    invalid_type_error: "Course duration must be a number",
  })
  .int("Course duration must be a whole number of months")
  .min(COURSE_DURATION_LIMITS.MIN_MONTHS, "Course duration must be at least 1 month")
  .max(
    COURSE_DURATION_LIMITS.MAX_MONTHS,
    `Course duration cannot exceed ${COURSE_DURATION_LIMITS.MAX_MONTHS} months`
  );

const skillSchema = z
  .string({ invalid_type_error: "Each skill must be a string" })
  .transform(normalizeDisplayText)
  .refine(
    (value) => value.length >= 1 && value.length <= SKILLS_LIMITS.MAX_LENGTH,
    `Each skill must be 1 to ${SKILLS_LIMITS.MAX_LENGTH} characters`
  );

const skillsSchema = z
  .array(skillSchema, {
    required_error: "Course skills are required",
    invalid_type_error: "Course skills must be an array",
  })
  .min(SKILLS_LIMITS.MIN, "At least one course skill is required")
  .max(SKILLS_LIMITS.MAX, `Course skills cannot exceed ${SKILLS_LIMITS.MAX} items`)
  .transform(normalizeUniqueStringList);

export const createCourseSchema = z
  .object({
    name: courseNameSchema,
    displayName: displayNameSchema.optional(),
    code: codeSchema,
    durationMonths: durationMonthsSchema,
    skills: skillsSchema,
    isActive: z.boolean({ invalid_type_error: "isActive must be a boolean" }).optional(),
  })
  .strict();

export const updateCourseSchema = z
  .object({
    name: courseNameSchema.optional(),
    displayName: displayNameSchema.optional(),
    code: codeSchema.optional(),
    durationMonths: durationMonthsSchema.optional(),
    skills: skillsSchema.optional(),
    isActive: z.boolean({ invalid_type_error: "isActive must be a boolean" }).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one course field is required",
    path: ["body"],
  });

export function validateCreateCourseInput(payload) {
  return validatePayload(createCourseSchema, payload);
}

export function validateUpdateCourseInput(payload) {
  return validatePayload(updateCourseSchema, payload);
}
