import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../../shared/errors/app-error.js";
import { createCertificateTokenLookupService } from "../services/certificate-token-lookup.service.js";

const VERIFY_TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz012345";
const STUDENT_ID = "a".repeat(24);

function buildCertificate(overrides = {}) {
  return {
    _id: "c".repeat(24),
    studentId: STUDENT_ID,
    courseId: "b".repeat(24),
    certificateNo: "JAADFA/26102301",
    registrationNo: "DL08/0036825",
    fullNameSnapshot: "Saqib Tauqueer",
    fatherNameSnapshot: "Mohammad Tauqueer",
    courseNameSnapshot: "Advanced Diploma in Financial Accounting",
    durationMonthsSnapshot: 6,
    skillsSnapshot: ["Tally Prime", "GST"],
    grade: "S",
    courseStartDate: new Date("2026-06-12T00:00:00.000Z"),
    courseEndDate: new Date("2026-12-12T00:00:00.000Z"),
    issueDate: new Date("2026-12-12T00:00:00.000Z"),
    verifyToken: VERIFY_TOKEN,
    status: "issued",
    ...overrides,
  };
}

function createLookupHarness({
  certificate = buildCertificate(),
  student = null,
  repository = {},
  studentRepository = {},
  settings = { key: "institute", verificationBaseUrl: "https://www.jamiaacademy.in/certificate" },
  settingsRepository = {},
} = {}) {
  const state = {
    tokens: [],
    studentIds: [],
    studentLookupCalls: 0,
    settingsKeys: [],
  };
  const service = createCertificateTokenLookupService({
    connectDb: async () => {},
    certificateRepository: {
      async findByVerifyToken(token) {
        state.tokens.push(token);
        return certificate;
      },
      ...repository,
    },
    studentRepository: {
      async findById(studentId) {
        state.studentIds.push(studentId);
        state.studentLookupCalls += 1;
        return student;
      },
      ...studentRepository,
    },
    settingsRepository: {
      async findByKey(key) {
        state.settingsKeys.push(key);
        return settings;
      },
      ...settingsRepository,
    },
  });
  return { service, state };
}

function assertReject(operation, expected) {
  return operation().then(
    () => assert.fail("Expected reject"),
    (error) => {
      assert.ok(error instanceof AppError, `Expected AppError, got ${error?.name}`);
      assert.equal(error.code, expected.code);
      assert.equal(error.statusCode, expected.statusCode);
      assert.equal(error.message, expected.message);
    }
  );
}

describe("certificate token lookup service", () => {
  it("returns public certificate metadata from stored snapshots", async () => {
    const { service, state } = createLookupHarness();

    const result = await service.lookupByToken(VERIFY_TOKEN);

    assert.deepEqual(state.tokens, [VERIFY_TOKEN]);
    assert.equal(state.studentLookupCalls, 0);
    assert.deepEqual(result, {
      certificateNo: "JAADFA/26102301",
      registrationNo: "DL08/0036825",
      fullName: "Saqib Tauqueer",
      fatherName: "Mohammad Tauqueer",
      courseName: "Advanced Diploma in Financial Accounting",
      durationMonths: 6,
      skills: ["Tally Prime", "GST"],
      grade: "S",
      courseStartDate: new Date("2026-06-12T00:00:00.000Z"),
      courseEndDate: new Date("2026-12-12T00:00:00.000Z"),
      issueDate: new Date("2026-12-12T00:00:00.000Z"),
      status: "issued",
      revokedAt: null,
      verificationBaseUrl: "https://www.jamiaacademy.in/certificate",
    });
    assert.deepEqual(state.settingsKeys, ["institute"]);
    assert.equal("id" in result, false);
    assert.equal("studentId" in result, false);
    assert.equal("courseId" in result, false);
    assert.equal("verifyToken" in result, false);
    assert.equal("revocationReason" in result, false);
  });

  it("returns the configured verification base URL and falls back to the default", async () => {
    const configured = createLookupHarness({
      settings: { key: "institute", verificationBaseUrl: "http://localhost:5173/certificate" },
    });
    const configuredResult = await configured.service.lookupByToken(VERIFY_TOKEN);
    assert.equal(configuredResult.verificationBaseUrl, "http://localhost:5173/certificate");

    const missing = createLookupHarness({ settings: null });
    const missingResult = await missing.service.lookupByToken(VERIFY_TOKEN);
    assert.equal(missingResult.verificationBaseUrl, "https://www.jamiaacademy.in/certificate");
  });

  it("falls back to the student record when name snapshots are missing", async () => {
    const { service, state } = createLookupHarness({
      certificate: buildCertificate({ fullNameSnapshot: undefined, fatherNameSnapshot: undefined }),
      student: { _id: STUDENT_ID, fullName: "Legacy Student", fatherName: "Legacy Father" },
    });

    const result = await service.lookupByToken(VERIFY_TOKEN);

    assert.deepEqual(state.studentIds, [STUDENT_ID]);
    assert.equal(result.fullName, "Legacy Student");
    assert.equal(result.fatherName, "Legacy Father");
  });

  it("returns 404 when the certificate is missing or its legacy student is unavailable", async () => {
    const { service: missingCertificate } = createLookupHarness({ certificate: null });
    await assertReject(() => missingCertificate.lookupByToken(VERIFY_TOKEN), {
      code: "CERTIFICATE_NOT_FOUND",
      statusCode: 404,
      message: "Certificate not found",
    });

    const { service: missingStudent } = createLookupHarness({
      certificate: buildCertificate({ fullNameSnapshot: undefined, fatherNameSnapshot: undefined }),
      student: null,
    });
    await assertReject(() => missingStudent.lookupByToken(VERIFY_TOKEN), {
      code: "CERTIFICATE_STUDENT_NOT_FOUND",
      statusCode: 404,
      message: "Student record for this certificate is unavailable",
    });
  });

  it("exposes revoked status without leaking the internal revocation reason", async () => {
    const { service } = createLookupHarness({
      certificate: buildCertificate({
        status: "revoked",
        revokedAt: new Date("2026-12-15T00:00:00.000Z"),
        revocationReason: "Internal note",
      }),
    });

    const result = await service.lookupByToken(VERIFY_TOKEN);
    assert.equal(result.status, "revoked");
    assert.equal(result.revokedAt.toISOString(), "2026-12-15T00:00:00.000Z");
    assert.equal("revocationReason" in result, false);
  });

  it("maps database failures to a safe public verification error", async () => {
    const { service } = createLookupHarness({
      repository: {
        async findByVerifyToken() {
          throw new Error("mongodb://secret@host failed");
        },
      },
    });

    await assertReject(() => service.lookupByToken(VERIFY_TOKEN), {
      code: "DB_UNAVAILABLE",
      statusCode: 503,
      message: "Unable to verify certificate right now. Please try again later.",
    });
  });
});
