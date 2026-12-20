import { z } from "zod";

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function hasDangerousKeys(value) {
  if (!value || typeof value !== "object") {
    return false;
  }

  return Object.keys(value).some((key) => key.startsWith("$") || key.includes("."));
}

function parseDateOnlyToUtc(value) {
  const match = DATE_ONLY_PATTERN.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

export function assertSafePayload(payload) {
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
}

export function typeErrorMessages(requiredMessage, invalidTypeMessage) {
  return {
    error: (issue) => (issue.input === undefined ? requiredMessage : invalidTypeMessage),
  };
}

export function validatePayload(schema, payload) {
  assertSafePayload(payload);
  return schema.parse(payload);
}

export const objectIdSchema = z
  .string(typeErrorMessages("Identifier is required", "Invalid identifier"))
  .trim()
  .regex(OBJECT_ID_PATTERN, "Invalid identifier");

export const dateOnlySchema = z
  .string(typeErrorMessages("Date is required", "Invalid date"))
  .trim()
  .refine(
    (value) => DATE_ONLY_PATTERN.test(value) && parseDateOnlyToUtc(value) !== null,
    "Date must be in YYYY-MM-DD format"
  )
  .transform((value) => parseDateOnlyToUtc(value));
