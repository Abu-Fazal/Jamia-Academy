import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../../shared/errors/app-error.js";
import {
  calculateCourseEndDate,
  normalizeToUtcDateOnly,
  resolveIssueDate,
} from "../services/certificate-date.service.js";
import { addMonthsUtc } from "../utils/add-months-utc.js";

describe("certificate date calculation", () => {
  it("adds months in UTC and clamps to the target month's last day", () => {
    assert.equal(
      addMonthsUtc(new Date("2026-01-31T00:00:00.000Z"), 1).toISOString(),
      "2026-02-28T00:00:00.000Z"
    );
    assert.equal(
      addMonthsUtc(new Date("2024-01-31T00:00:00.000Z"), 1).toISOString(),
      "2024-02-29T00:00:00.000Z"
    );
    assert.equal(
      addMonthsUtc(new Date("2025-12-31T00:00:00.000Z"), 2).toISOString(),
      "2026-02-28T00:00:00.000Z"
    );
    assert.equal(
      addMonthsUtc(new Date("2025-11-30T00:00:00.000Z"), 3).toISOString(),
      "2026-02-28T00:00:00.000Z"
    );
    assert.equal(
      addMonthsUtc(new Date("2026-01-31T10:15:30.123Z"), 1).toISOString(),
      "2026-02-28T10:15:30.123Z"
    );
  });

  it("rejects invalid dates and fractional months", () => {
    assert.throws(() => addMonthsUtc(new Date("invalid"), 1), TypeError);
    assert.throws(() => addMonthsUtc(new Date("2026-01-31T00:00:00.000Z"), 1.5), TypeError);
  });

  it("normalizes course start date and calculates the UTC end date", () => {
    const result = calculateCourseEndDate({
      courseStartDate: new Date("2026-06-12T15:30:45.000Z"),
      durationMonths: 6,
    });

    assert.equal(result.toISOString(), "2026-12-12T00:00:00.000Z");

    assert.throws(
      () =>
        calculateCourseEndDate({
          courseStartDate: new Date("2026-06-12T00:00:00.000Z"),
          durationMonths: 0,
        }),
      (error) =>
        error instanceof AppError &&
        error.code === "INVALID_COURSE_DURATION" &&
        error.statusCode === 400
    );
  });

  it("resolves issue date, defaults to UTC date-only now, and rejects early dates", () => {
    const courseEndDate = new Date("2026-12-12T00:00:00.000Z");

    assert.equal(
      resolveIssueDate({
        courseEndDate,
        now: () => new Date("2026-12-12T15:45:30.000Z"),
      }).toISOString(),
      "2026-12-12T00:00:00.000Z"
    );

    assert.equal(
      resolveIssueDate({
        issueDate: new Date("2026-12-20T18:30:00.000Z"),
        courseEndDate,
      }).toISOString(),
      "2026-12-20T00:00:00.000Z"
    );

    assert.throws(
      () =>
        resolveIssueDate({
          issueDate: new Date("2026-12-11T00:00:00.000Z"),
          courseEndDate,
        }),
      (error) =>
        error instanceof AppError && error.code === "INVALID_ISSUE_DATE" && error.statusCode === 400
    );
  });

  it("rejects invalid date values when normalizing", () => {
    assert.throws(
      () => normalizeToUtcDateOnly("2026-06-12"),
      (error) =>
        error instanceof AppError && error.code === "INVALID_DATE" && error.statusCode === 400
    );
  });
});
