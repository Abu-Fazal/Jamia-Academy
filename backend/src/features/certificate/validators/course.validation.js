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
import { typeErrorMessages, validatePayload } from "./validation.utils.js";

const courseNameSchema = z
  .string(typeErrorMessages("Course name is required", "Invalid course name"))
  .transform(normalizeUpperText)
  .refine(
    (value) => value.length >= 2 && value.length <= 120,
    "Course name must be 2 to 120 characters"
  );

const displayNameSchema = z
  .string({ error: "Invalid course display name" })
  .transform(normalizeDisplayText)
  .refine(
    (value) => value.length >= 2 && value.length <= 120,
    "Course display name must be 2 to 120 characters"
  );

const codeSchema = z
  .string(typeErrorMessages("Course code is required", "Invalid course code"))
  .transform(normalizeUpperText)
  .refine(
    (value) => COURSE_CODE_PATTERN.test(value),
    "Course code must be 2 to 12 uppercase letters or digits"
  );

const durationMonthsSchema = z
  .number(typeErrorMessages("Course duration is required", "Course duration must be a number"))
  .int("Course duration must be a whole number of months")
  .min(COURSE_DURATION_LIMITS.MIN_MONTHS, "Course duration must be at least 1 month")
  .max(
    COURSE_DURATION_LIMITS.MAX_MONTHS,
    `Course duration cannot exceed ${COURSE_DURATION_LIMITS.MAX_MONTHS} months`
  );

const skillSchema = z
  .string({ error: "Each skill must be a string" })
  .transform(normalizeDisplayText)
  .refine(
    (value) => value.length >= 1 && value.length <= SKILLS_LIMITS.MAX_LENGTH,
    `Each skill must be 1 to ${SKILLS_LIMITS.MAX_LENGTH} characters`
  );

const skillsSchema = z
  .array(
    skillSchema,
    typeErrorMessages("Course skills are required", "Course skills must be an array")
  )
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
  })
  .strict();

export const updateCourseSchema = z
  .object({
    name: courseNameSchema.optional(),
    displayName: displayNameSchema.optional(),
    code: codeSchema.optional(),
    durationMonths: durationMonthsSchema.optional(),
    skills: skillsSchema.optional(),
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
