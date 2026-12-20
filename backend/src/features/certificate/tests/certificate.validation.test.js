import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import {
  validateCertificateToken,
  validateIssueCertificateInput,
  validateRevokeCertificateInput,
} from "../validators/certificate.validation.js";
import {
  validateCreateCourseInput,
  validateUpdateCourseInput,
} from "../validators/course.validation.js";
import {
  validateCreateStudentInput,
  validateUpdateStudentInput,
} from "../validators/student.validation.js";

const STUDENT_ID = "a".repeat(24);
const COURSE_ID = "b".repeat(24);
const VERIFY_TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz012345";

function assertZodError(operation) {
  let caught;
  assert.throws(operation, (error) => {
    caught = error;
    return error instanceof z.ZodError;
  });
  return caught;
}

describe("course validation", () => {
  it("normalizes create input and deduplicates skills", () => {
    const result = validateCreateCourseInput({
      name: "  advanced   excel ",
      displayName: "  Advanced   Excel ",
      code: " advxl ",
      durationMonths: 3,
      skills: [" Pivot Tables ", "pivot tables", "Data Cleaning"],
    });

    assert.deepEqual(result, {
      name: "ADVANCED EXCEL",
      displayName: "Advanced Excel",
      code: "ADVXL",
      durationMonths: 3,
      skills: ["Pivot Tables", "Data Cleaning"],
    });
  });

  it("supports partial update and rejects empty or unsafe payloads", () => {
    assert.deepEqual(validateUpdateCourseInput({ durationMonths: 6 }), {
      durationMonths: 6,
    });

    assertZodError(() => validateUpdateCourseInput({}));
    assertZodError(() => validateUpdateCourseInput({ isActive: false }));
    assertZodError(() => validateCreateCourseInput({ name: "Advanced Excel", $set: {} }));
    assertZodError(() => validateUpdateCourseInput({ "name.inner": "Advanced Excel" }));
    assertZodError(() => validateCreateCourseInput([]));
  });

  it("rejects invalid course fields and unknown properties", () => {
    const validBase = {
      name: "Advanced Excel",
      code: "AEX",
      durationMonths: 3,
      skills: ["Excel"],
    };

    assertZodError(() => validateCreateCourseInput({ ...validBase, code: "A" }));
    assertZodError(() => validateCreateCourseInput({ ...validBase, durationMonths: 0 }));
    assertZodError(() => validateCreateCourseInput({ ...validBase, durationMonths: 1.5 }));
    assertZodError(() => validateCreateCourseInput({ ...validBase, durationMonths: 121 }));
    assertZodError(() => validateCreateCourseInput({ ...validBase, skills: [] }));
    assertZodError(() => validateCreateCourseInput({ ...validBase, skills: ["  "] }));
    assertZodError(() =>
      validateCreateCourseInput({
        ...validBase,
        skills: Array.from({ length: 31 }, (_, i) => `S${i}`),
      })
    );
    assertZodError(() => validateCreateCourseInput({ ...validBase, certificateNo: "JA/123" }));
  });
});

describe("student validation", () => {
  it("normalizes display text for create and partial update", () => {
    assert.deepEqual(
      validateCreateStudentInput({
        fullName: "  saqib   tauqueer ",
        fatherName: "  mohammad   tauqueer ",
      }),
      {
        fullName: "saqib tauqueer",
        fatherName: "mohammad tauqueer",
      }
    );

    assert.deepEqual(validateUpdateStudentInput({ fatherName: "  Mohammad   Tauqueer " }), {
      fatherName: "Mohammad Tauqueer",
    });
  });

  it("rejects invalid names, empty updates, and unknown fields", () => {
    assertZodError(() =>
      validateCreateStudentInput({ fullName: "123abc", fatherName: "Valid Father" })
    );
    assertZodError(() =>
      validateCreateStudentInput({ fullName: "Valid Name", fatherName: "123 Father" })
    );
    assertZodError(() => validateUpdateStudentInput({}));
    assertZodError(() =>
      validateCreateStudentInput({
        fullName: "Valid Name",
        fatherName: "Valid Father",
        phone: "9999999999",
      })
    );
    assertZodError(() =>
      validateCreateStudentInput({
        fullName: "Valid Name",
        fatherName: "Valid Father",
        $where: "return true",
      })
    );
  });
});

describe("certificate validation", () => {
  it("parses issue input into UTC dates and normalized grade", () => {
    const result = validateIssueCertificateInput({
      studentId: STUDENT_ID,
      courseId: COURSE_ID,
      courseStartDate: "2026-06-12",
      issueDate: "2026-12-12",
      grade: " a+ ",
    });

    assert.equal(result.studentId, STUDENT_ID);
    assert.equal(result.courseId, COURSE_ID);
    assert.equal(result.grade, "A+");
    assert.ok(result.courseStartDate instanceof Date);
    assert.ok(result.issueDate instanceof Date);
    assert.equal(result.courseStartDate.toISOString(), "2026-06-12T00:00:00.000Z");
    assert.equal(result.issueDate.toISOString(), "2026-12-12T00:00:00.000Z");
  });

  it("defaults grade to S when omitted", () => {
    const result = validateIssueCertificateInput({
      studentId: STUDENT_ID,
      courseId: COURSE_ID,
      courseStartDate: "2026-06-12",
      issueDate: "2026-12-12",
    });

    assert.equal(result.grade, "S");
  });

  it("allows issueDate to be omitted for service-side defaulting", () => {
    const result = validateIssueCertificateInput({
      studentId: STUDENT_ID,
      courseId: COURSE_ID,
      courseStartDate: "2026-06-12",
      grade: "S",
    });

    assert.equal(result.issueDate, undefined);
  });

  it("rejects invalid identifiers, dates, grades, and derived fields", () => {
    const validBase = {
      studentId: STUDENT_ID,
      courseId: COURSE_ID,
      courseStartDate: "2026-06-12",
      issueDate: "2026-12-12",
      grade: "S",
    };

    assertZodError(() => validateIssueCertificateInput({ ...validBase, studentId: "invalid" }));
    assertZodError(() => validateIssueCertificateInput({ ...validBase, courseId: undefined }));
    assertZodError(() =>
      validateIssueCertificateInput({ ...validBase, courseStartDate: "2026-02-30" })
    );
    assertZodError(() =>
      validateIssueCertificateInput({ ...validBase, courseStartDate: "2026-06-12T00:00:00Z" })
    );
    assertZodError(() => validateIssueCertificateInput({ ...validBase, grade: "A!" }));
    assertZodError(() => validateIssueCertificateInput({ ...validBase, certificateNo: "JA/123" }));
    assertZodError(() => validateIssueCertificateInput({ ...validBase, durationMonths: 6 }));
    assertZodError(() => validateIssueCertificateInput({ ...validBase, $set: { grade: "S" } }));
  });

  it("validates revoke payloads safely", () => {
    assert.deepEqual(validateRevokeCertificateInput(), {});
    assert.deepEqual(validateRevokeCertificateInput({}), {});
    assert.deepEqual(validateRevokeCertificateInput({ reason: "  Wrong   grade " }), {
      reason: "Wrong grade",
    });

    assertZodError(() => validateRevokeCertificateInput({ reason: "no" }));
    assertZodError(() => validateRevokeCertificateInput({ reason: null }));
    assertZodError(() => validateRevokeCertificateInput({ reason: "Valid reason", extra: true }));
    assertZodError(() => validateRevokeCertificateInput({ $unset: { status: "" } }));
  });

  it("validates public verification tokens", () => {
    assert.equal(validateCertificateToken(` ${VERIFY_TOKEN} `), VERIFY_TOKEN);
    assertZodError(() => validateCertificateToken("short-token"));
    assertZodError(() => validateCertificateToken(`${VERIFY_TOKEN}!`));
    assertZodError(() => validateCertificateToken(123));
    assertZodError(() => validateCertificateToken(undefined));
  });
});
