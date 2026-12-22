import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../../shared/errors/app-error.js";
import { createCertificateManagementService } from "../services/certificate-management.service.js";

const CERTIFICATE_ID = "c".repeat(24);

function buildCertificate(overrides = {}) {
  return {
    _id: CERTIFICATE_ID,
    studentId: "a".repeat(24),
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
    verifyToken: "AbCdEfGhIjKlMnOpQrStUvWxYz012345",
    status: "issued",
    createdAt: new Date("2026-12-12T10:00:00.000Z"),
    updatedAt: new Date("2026-12-12T10:00:00.000Z"),
    ...overrides,
  };
}

function createManagementHarness({
  certificate = buildCertificate(),
  repository = {},
  now = () => new Date("2026-12-20T15:30:45.000Z"),
} = {}) {
  const state = { revokes: [], auditEvents: [] };
  const service = createCertificateManagementService({
    connectDb: async () => {},
    now,
    auditService: {
      async record(event) {
        state.auditEvents.push(event);
      },
    },
    repository: {
      async findAll() {
        return [certificate];
      },
      async findById() {
        return certificate;
      },
      async revokeById(id, revokeData) {
        state.revokes.push({ id, revokeData });
        return { ...certificate, status: "revoked", ...revokeData };
      },
      ...repository,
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
    }
  );
}

describe("certificate management service", () => {
  it("lists and reads certificates with admin DTOs", async () => {
    const { service } = createManagementHarness();

    const list = await service.listCertificates();
    assert.deepEqual(list.pagination, {
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
    assert.equal(list.certificates.length, 1);
    assert.equal(list.certificates[0].id, CERTIFICATE_ID);
    assert.equal(list.certificates[0].fullNameSnapshot, "Saqib Tauqueer");
    assert.equal(list.certificates[0].fatherNameSnapshot, "Mohammad Tauqueer");
    assert.equal(list.certificates[0].verifyToken, "AbCdEfGhIjKlMnOpQrStUvWxYz012345");
    assert.equal(list.certificates[0].revokedAt, null);
    assert.equal(list.certificates[0].revocationReason, null);
    assert.deepEqual(list.certificates[0].skillsSnapshot, ["Tally Prime", "GST"]);

    const single = await service.getCertificate(CERTIFICATE_ID);
    assert.deepEqual(single, list.certificates[0]);
  });

  it("revokes an issued certificate with a UTC date-only timestamp and optional reason", async () => {
    const { service, state } = createManagementHarness();

    const revoked = await service.revokeCertificate(CERTIFICATE_ID, {
      reason: "Issued with incorrect grade",
    });

    assert.equal(revoked.status, "revoked");
    assert.equal(revoked.revokedAt.toISOString(), "2026-12-20T00:00:00.000Z");
    assert.equal(revoked.revocationReason, "Issued with incorrect grade");
    assert.deepEqual(state.auditEvents, [
      {
        action: "certificate.revoked",
        entityType: "certificate",
        entityId: CERTIFICATE_ID,
        before: {
          status: "issued",
          certificateNo: "JAADFA/26102301",
        },
        after: {
          status: "revoked",
          revokedAt: new Date("2026-12-20T00:00:00.000Z"),
          revocationReason: "Issued with incorrect grade",
        },
        context: {},
      },
    ]);
    assert.deepEqual(state.revokes, [
      {
        id: CERTIFICATE_ID,
        revokeData: {
          revokedAt: new Date("2026-12-20T00:00:00.000Z"),
          revocationReason: "Issued with incorrect grade",
        },
      },
    ]);

    const { service: withoutReason, state: withoutReasonState } = createManagementHarness();
    const revokedWithoutReason = await withoutReason.revokeCertificate(CERTIFICATE_ID);
    assert.equal(revokedWithoutReason.revokedAt.toISOString(), "2026-12-20T00:00:00.000Z");
    assert.equal("revocationReason" in withoutReasonState.revokes[0].revokeData, false);
  });

  it("rejects missing, already revoked, and non-issued certificates", async () => {
    const { service: missing } = createManagementHarness({
      repository: {
        async findById() {
          return null;
        },
      },
    });
    await assertReject(() => missing.getCertificate(CERTIFICATE_ID), {
      code: "CERTIFICATE_NOT_FOUND",
      statusCode: 404,
    });
    await assertReject(() => missing.revokeCertificate(CERTIFICATE_ID), {
      code: "CERTIFICATE_NOT_FOUND",
      statusCode: 404,
    });

    const { service: alreadyRevoked } = createManagementHarness({
      certificate: buildCertificate({
        status: "revoked",
        revokedAt: new Date("2026-12-15T00:00:00.000Z"),
      }),
    });
    await assertReject(() => alreadyRevoked.revokeCertificate(CERTIFICATE_ID), {
      code: "CERTIFICATE_ALREADY_REVOKED",
      statusCode: 409,
    });

    const { service: pending } = createManagementHarness({
      certificate: buildCertificate({ status: "pending_info" }),
    });
    await assertReject(() => pending.revokeCertificate(CERTIFICATE_ID), {
      code: "CERTIFICATE_NOT_ISSUED",
      statusCode: 409,
    });

    const { service: raceLost } = createManagementHarness({
      repository: {
        async revokeById() {
          return null;
        },
      },
    });
    await assertReject(() => raceLost.revokeCertificate(CERTIFICATE_ID), {
      code: "CERTIFICATE_REVOKE_CONFLICT",
      statusCode: 409,
    });
  });

  it("maps database, cast, and validation failures safely", async () => {
    const { service: dbFailure } = createManagementHarness({
      repository: {
        async findAll() {
          throw new Error("connection refused");
        },
      },
    });
    await assertReject(() => dbFailure.listCertificates(), {
      code: "DB_UNAVAILABLE",
      statusCode: 503,
    });

    const castError = new Error("cast");
    castError.name = "CastError";
    const { service: castFailure } = createManagementHarness({
      repository: {
        async findById() {
          throw castError;
        },
      },
    });
    await assertReject(() => castFailure.getCertificate(CERTIFICATE_ID), {
      code: "INVALID_CERTIFICATE_ID",
      statusCode: 400,
    });

    const validationError = new Error("validation");
    validationError.name = "ValidationError";
    const { service: validationFailure } = createManagementHarness({
      repository: {
        async revokeById() {
          throw validationError;
        },
      },
    });
    await assertReject(() => validationFailure.revokeCertificate(CERTIFICATE_ID), {
      code: "INVALID_CERTIFICATE_DATA",
      statusCode: 400,
    });
  });
});
