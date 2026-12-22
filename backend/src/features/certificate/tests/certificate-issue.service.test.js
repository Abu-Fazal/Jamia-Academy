import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../../shared/errors/app-error.js";
import { createCertificateIssueService } from "../services/certificate-issue.service.js";
import { createCertificateNumberService } from "../services/certificate-number.service.js";

const STUDENT_ID = "a".repeat(24);
const COURSE_ID = "b".repeat(24);
const ISSUED_ID = "c".repeat(24);
const COURSE_START_DATE = new Date("2026-06-12T00:00:00.000Z");
const ISSUE_DATE = new Date("2026-12-12T00:00:00.000Z");

function buildCourse(overrides = {}) {
  return {
    _id: COURSE_ID,
    name: "ADVANCED DIPLOMA IN FINANCIAL ACCOUNTING",
    displayName: "Advanced Diploma in Financial Accounting",
    code: "ADFA",
    durationMonths: 6,
    skills: ["Tally Prime", "GST"],
    ...overrides,
  };
}

function validInput(overrides = {}) {
  return {
    studentId: STUDENT_ID,
    courseId: COURSE_ID,
    courseStartDate: new Date(COURSE_START_DATE),
    issueDate: new Date(ISSUE_DATE),
    grade: "S",
    ...overrides,
  };
}

function createHarness(overrides = {}) {
  const state = {
    sequence: 102300,
    counterKeys: [],
    createdPayloads: [],
    auditEvents: [],
    connectCalls: 0,
    tokenCalls: 0,
  };

  const numberService = createCertificateNumberService({
    counterRepository: {
      async nextSequence(counterKey) {
        state.counterKeys.push(counterKey);
        state.sequence += 1;
        return state.sequence;
      },
    },
  });

  const tokenService = {
    generateToken() {
      state.tokenCalls += 1;
      return `T${String(state.tokenCalls).padStart(31, "0")}`;
    },
  };

  const defaultDependencies = {
    connectDb: async () => {
      state.connectCalls += 1;
    },
    now: () => new Date("2026-12-20T15:30:00.000Z"),
    studentRepository: {
      async findById(studentId) {
        return studentId === STUDENT_ID
          ? {
              _id: STUDENT_ID,
              fullName: "Saqib Tauqueer",
              fatherName: "Mohammad Tauqueer",
            }
          : null;
      },
    },
    courseRepository: {
      async findById(courseId) {
        return courseId === COURSE_ID ? buildCourse() : null;
      },
    },
    settingsRepository: {
      async findByKey(key) {
        return {
          key,
          registrationNo: "DL08/0036825",
          certificatePrefix: "JA",
        };
      },
    },
    auditService: {
      async record(event) {
        state.auditEvents.push(event);
      },
    },
    certificateRepository: {
      async findIssuedByStudentAndCourse() {
        return null;
      },
      async createCertificate(data) {
        state.createdPayloads.push(data);
        return { _id: ISSUED_ID, ...data };
      },
    },
  };

  const service = createCertificateIssueService({
    ...defaultDependencies,
    numberService,
    tokenService,
    ...overrides,
  });

  return { service, state };
}

describe("certificate issue service", () => {
  it("issues a certificate with atomic number, token, dates, and course snapshots", async () => {
    const { service, state } = createHarness();

    const result = await service.issueCertificate(validInput());

    assert.equal(state.connectCalls, 1);
    assert.deepEqual(state.counterKeys, ["ADFA-26"]);
    assert.equal(state.createdPayloads.length, 1);
    assert.equal(result.id, ISSUED_ID);
    assert.equal(result.studentId, STUDENT_ID);
    assert.equal(result.courseId, COURSE_ID);
    assert.equal(result.registrationNo, "DL08/0036825");
    assert.equal(result.fullNameSnapshot, "Saqib Tauqueer");
    assert.equal(result.fatherNameSnapshot, "Mohammad Tauqueer");
    assert.equal(result.courseNameSnapshot, "Advanced Diploma in Financial Accounting");
    assert.equal(result.durationMonthsSnapshot, 6);
    assert.deepEqual(result.skillsSnapshot, ["Tally Prime", "GST"]);
    assert.equal(result.grade, "S");
    assert.equal(result.courseStartDate.toISOString(), "2026-06-12T00:00:00.000Z");
    assert.equal(result.courseEndDate.toISOString(), "2026-12-12T00:00:00.000Z");
    assert.equal(result.issueDate.toISOString(), "2026-12-12T00:00:00.000Z");
    assert.equal(result.certificateNo, "JAADFA/26102301");
    assert.match(result.verifyToken, /^[A-Za-z0-9_-]{32}$/);
    assert.equal(result.status, "issued");

    const saved = state.createdPayloads[0];
    assert.equal(saved.certificateNo, "JAADFA/26102301");
    assert.equal(saved.status, "issued");
    assert.equal(saved.fullNameSnapshot, "Saqib Tauqueer");
    assert.equal(saved.fatherNameSnapshot, "Mohammad Tauqueer");
    assert.notEqual(saved.skillsSnapshot, undefined);

    assert.equal(state.auditEvents.length, 1);
    assert.equal(state.auditEvents[0].action, "certificate.issued");
    assert.equal(state.auditEvents[0].entityType, "certificate");
    assert.equal(state.auditEvents[0].entityId, ISSUED_ID);
    assert.equal(state.auditEvents[0].after.certificateNo, "JAADFA/26102301");
    assert.equal("verifyToken" in state.auditEvents[0].after, false);
  });

  it("rejects issuing a duplicate certificate for the same student and course", async () => {
    const { service, state } = createHarness({
      certificateRepository: {
        async findIssuedByStudentAndCourse() {
          return { _id: ISSUED_ID, status: "issued" };
        },
        async createCertificate() {
          assert.fail("createCertificate must not run for duplicate issue");
        },
      },
    });

    await assert.rejects(
      () => service.issueCertificate(validInput()),
      (error) =>
        error instanceof AppError &&
        error.code === "CERTIFICATE_ALREADY_ISSUED" &&
        error.statusCode === 409
    );

    assert.equal(state.createdPayloads.length, 0);
    assert.deepEqual(state.counterKeys, []);
    assert.equal(state.auditEvents.length, 0);
  });

  it("maps partial unique index collisions to a duplicate issue conflict without retrying", async () => {
    let attempts = 0;
    const { service } = createHarness({
      certificateRepository: {
        async findIssuedByStudentAndCourse() {
          return null;
        },
        async createCertificate() {
          attempts += 1;
          const error = new Error("E11000 duplicate key error");
          error.code = 11000;
          error.keyPattern = { studentId: 1, courseId: 1 };
          throw error;
        },
      },
    });

    await assert.rejects(
      () => service.issueCertificate(validInput()),
      (error) =>
        error instanceof AppError &&
        error.code === "CERTIFICATE_ALREADY_ISSUED" &&
        error.statusCode === 409
    );

    assert.equal(attempts, 1);
  });

  it("defaults issue date to UTC date-only now and uses its year in the certificate number", async () => {
    const { service, state } = createHarness({
      now: () => new Date("2027-01-05T18:45:00.000Z"),
    });
    const input = validInput();
    delete input.issueDate;

    const result = await service.issueCertificate(input);

    assert.equal(result.issueDate.toISOString(), "2027-01-05T00:00:00.000Z");
    assert.equal(result.certificateNo, "JAADFA/27102301");
    assert.deepEqual(state.counterKeys, ["ADFA-27"]);
  });

  it("rejects issue dates before the computed course end date without consuming a number", async () => {
    const { service, state } = createHarness();

    await assert.rejects(
      () =>
        service.issueCertificate(validInput({ issueDate: new Date("2026-12-11T00:00:00.000Z") })),
      (error) =>
        error instanceof AppError && error.code === "INVALID_ISSUE_DATE" && error.statusCode === 400
    );

    assert.equal(state.createdPayloads.length, 0);
    assert.deepEqual(state.counterKeys, []);
  });

  it("returns safe domain errors for missing or incomplete records and settings", async () => {
    const cases = [
      {
        name: "missing student",
        dependencies: {
          studentRepository: {
            async findById() {
              return null;
            },
          },
        },
        code: "STUDENT_NOT_FOUND",
        statusCode: 404,
      },
      {
        name: "missing course",
        dependencies: {
          courseRepository: {
            async findById() {
              return null;
            },
          },
        },
        code: "COURSE_NOT_FOUND",
        statusCode: 404,
      },
      {
        name: "invalid course duration",
        dependencies: {
          courseRepository: {
            async findById() {
              return buildCourse({ durationMonths: 0 });
            },
          },
        },
        code: "COURSE_DATA_INCOMPLETE",
        statusCode: 400,
      },
      {
        name: "missing course skills",
        dependencies: {
          courseRepository: {
            async findById() {
              return buildCourse({ skills: [] });
            },
          },
        },
        code: "COURSE_DATA_INCOMPLETE",
        statusCode: 400,
      },
      {
        name: "missing institute settings",
        dependencies: {
          settingsRepository: {
            async findByKey() {
              return null;
            },
          },
        },
        code: "SETTINGS_NOT_FOUND",
        statusCode: 503,
      },
      {
        name: "incomplete institute settings",
        dependencies: {
          settingsRepository: {
            async findByKey() {
              return { certificatePrefix: "JA" };
            },
          },
        },
        code: "SETTINGS_INCOMPLETE",
        statusCode: 503,
      },
      {
        name: "invalid numbering prefix",
        dependencies: {
          settingsRepository: {
            async findByKey() {
              return {
                registrationNo: "DL08/0036825",
                certificatePrefix: "J",
              };
            },
          },
        },
        code: "INVALID_NUMBERING_CONFIG",
        statusCode: 503,
      },
    ];

    for (const testCase of cases) {
      const { service, state } = createHarness(testCase.dependencies);

      await assert.rejects(
        () => service.issueCertificate(validInput()),
        (error) =>
          error instanceof AppError &&
          error.code === testCase.code &&
          error.statusCode === testCase.statusCode,
        testCase.name
      );
      assert.equal(state.createdPayloads.length, 0, testCase.name);
    }
  });

  it("retries with a new number and token when certificate creation hits a duplicate key", async () => {
    let attempts = 0;
    const { service, state } = createHarness({
      certificateRepository: {
        async createCertificate(data) {
          attempts += 1;
          state.createdPayloads.push(data);
          if (attempts === 1) {
            const error = new Error("duplicate identifier");
            error.code = 11000;
            throw error;
          }
          return { _id: ISSUED_ID, ...data };
        },
      },
    });

    const result = await service.issueCertificate(validInput());

    assert.equal(attempts, 2);
    assert.equal(result.certificateNo, "JAADFA/26102302");
    assert.equal(state.createdPayloads[0].certificateNo, "JAADFA/26102301");
    assert.equal(state.createdPayloads[1].certificateNo, "JAADFA/26102302");
    assert.deepEqual(state.counterKeys, ["ADFA-26", "ADFA-26"]);
    assert.notEqual(state.createdPayloads[0].verifyToken, state.createdPayloads[1].verifyToken);
  });

  it("throws a conflict error after exhausting duplicate-key retries", async () => {
    let attempts = 0;
    const { service } = createHarness({
      maxIssueAttempts: 3,
      certificateRepository: {
        async createCertificate() {
          attempts += 1;
          const error = new Error("duplicate identifier");
          error.code = 11000;
          throw error;
        },
      },
    });

    await assert.rejects(
      () => service.issueCertificate(validInput()),
      (error) =>
        error instanceof AppError &&
        error.code === "CERTIFICATE_ID_CONFLICT" &&
        error.statusCode === 503
    );
    assert.equal(attempts, 3);
  });

  it("maps database, validation, and cast failures to safe application errors", async () => {
    const cases = [
      {
        name: "database connection failure",
        dependencies: {
          connectDb: async () => {
            throw new Error("connection refused");
          },
        },
        code: "DB_UNAVAILABLE",
        statusCode: 503,
      },
      {
        name: "certificate model validation failure",
        dependencies: {
          certificateRepository: {
            async createCertificate() {
              const error = new Error("invalid certificate data");
              error.name = "ValidationError";
              throw error;
            },
          },
        },
        code: "INVALID_CERTIFICATE_DATA",
        statusCode: 400,
      },
      {
        name: "student or course cast failure",
        dependencies: {
          studentRepository: {
            async findById() {
              const error = new Error("invalid identifier");
              error.name = "CastError";
              throw error;
            },
          },
        },
        code: "INVALID_IDENTIFIER",
        statusCode: 400,
      },
    ];

    for (const testCase of cases) {
      const { service } = createHarness(testCase.dependencies);

      await assert.rejects(
        () => service.issueCertificate(validInput()),
        (error) =>
          error instanceof AppError &&
          error.code === testCase.code &&
          error.statusCode === testCase.statusCode,
        testCase.name
      );
    }
  });
});
