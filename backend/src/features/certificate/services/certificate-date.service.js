import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { addMonthsUtc } from "../utils/add-months-utc.js";

export function normalizeToUtcDateOnly(value) {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) {
    throw new AppError(
      "A valid calendar date is required",
      HTTP_STATUS.BAD_REQUEST,
      "INVALID_DATE"
    );
  }

  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
}

export function calculateCourseEndDate({ courseStartDate, durationMonths }) {
  const startDate = normalizeToUtcDateOnly(courseStartDate);

  if (!Number.isInteger(durationMonths) || durationMonths < 1) {
    throw new AppError(
      "Course duration must be a positive whole number of months",
      HTTP_STATUS.BAD_REQUEST,
      "INVALID_COURSE_DURATION"
    );
  }

  return addMonthsUtc(startDate, durationMonths);
}

export function resolveIssueDate({ issueDate, courseEndDate, now = () => new Date() }) {
  const endDate = normalizeToUtcDateOnly(courseEndDate);
  const resolvedIssueDate =
    issueDate === undefined || issueDate === null
      ? normalizeToUtcDateOnly(now())
      : normalizeToUtcDateOnly(issueDate);

  if (resolvedIssueDate.getTime() < endDate.getTime()) {
    throw new AppError(
      "Issue date cannot be before the course end date",
      HTTP_STATUS.BAD_REQUEST,
      "INVALID_ISSUE_DATE"
    );
  }

  return resolvedIssueDate;
}
