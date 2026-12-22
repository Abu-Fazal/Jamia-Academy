import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import { describe, it } from "node:test";
import request from "supertest";
import { createApp } from "../../../bootstrap/app.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { createAdminAuthMiddleware } from "../../../shared/middleware/auth.middleware.js";
import { createAdminAuthController } from "../admin-auth.controller.js";
import { createAdminRouter } from "../admin.routes.js";
import { createAdminCertificateController } from "../certificate-admin.controller.js";
import { createAdminAuthService } from "../services/admin-auth.service.js";

const ORIGIN = "http://localhost:5173";
const CERTIFICATE_ID = "c".repeat(24);
const STUDENT_ID = "a".repeat(24);
const COURSE_ID = "b".repeat(24);
const TEST_USERNAME = "jamia-admin";
const TEST_PASSWORD = "StrongTestPassword!123";
const TEST_SECRET = "test-admin-jwt-secret-0123456789abcdef";
const SALT = Buffer.from("0123456789abcdef", "utf8");
const PASSWORD_HASH = `scrypt$${SALT.toString("base64url")}$${scryptSync(
  TEST_PASSWORD,
  SALT,
  64
).toString("base64url")}`;
const AUTH_CONFIG = Object.freeze({
  adminUsername: TEST_USERNAME,
  adminPasswordHash: PASSWORD_HASH,
  adminJwtSecret: TEST_SECRET,
});

function buildCertificateAdminApp(overrides = {}) {
  const state = {
    issueInputs: [],
    revokeInputs: [],
  };

  const certificate = {
    id: CERTIFICATE_ID,
    studentId: STUDENT_ID,
    courseId: COURSE_ID,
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
    issueDate: new Date("2026-12-20T00:00:00.000Z"),
    verifyToken: "AbCdEfGhIjKlMnOpQrStUvWxYz012345",
    status: "issued",
    revokedAt: null,
    revocationReason: null,
  };

  const issueService = {
    async issueCertificate(input) {
      state.issueInputs.push(input);
      return { ...certificate, grade: input.grade };
    },
    ...overrides.issueService,
  };

  const managementService = {
    async listCertificates() {
      return {
        certificates: [certificate],
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };
    },
    async getCertificate(id) {
      return { ...certificate, id };
    },
    async revokeCertificate(id, input) {
      state.revokeInputs.push({ id, input });
      return {
        ...certificate,
        id,
        status: "revoked",
        revokedAt: new Date("2026-12-21T00:00:00.000Z"),
        revocationReason: input?.reason ?? null,
      };
    },
    ...overrides.managementService,
  };

  const authService = createAdminAuthService({ envConfig: AUTH_CONFIG });
  const adminRouter = createAdminRouter({
    authMiddleware: createAdminAuthMiddleware({ authService }),
    authController: createAdminAuthController({ service: authService }),
    certificateController: createAdminCertificateController({
      issueService,
      managementService,
    }),
  });

  return { app: createApp({ adminRouter }), state };
}

async function login(app) {
  const res = await request(app)
    .post("/api/v1/admin/auth/login")
    .set("Origin", ORIGIN)
    .send({ username: TEST_USERNAME, password: TEST_PASSWORD });
  assert.equal(res.status, 200);
  return res.body.data.accessToken;
}

describe("admin certificate routes", () => {
  it("requires admin authentication for certificate management routes", async () => {
    const { app } = buildCertificateAdminApp();

    for (const [method, url] of [
      ["get", "/api/v1/admin/certificates"],
      ["post", "/api/v1/admin/certificates"],
      ["get", `/api/v1/admin/certificates/${CERTIFICATE_ID}`],
      ["post", `/api/v1/admin/certificates/${CERTIFICATE_ID}/revoke`],
    ]) {
      const res = await request(app)[method](url).set("Origin", ORIGIN);
      assert.equal(res.status, 401, `${method.toUpperCase()} ${url}`);
    }
  });

  it("issues certificates using the strict validator before calling the issue service", async () => {
    const { app, state } = buildCertificateAdminApp();
    const token = await login(app);

    const res = await request(app)
      .post("/api/v1/admin/certificates")
      .set("Origin", ORIGIN)
      .set("Authorization", `Bearer ${token}`)
      .send({
        studentId: STUDENT_ID,
        courseId: COURSE_ID,
        courseStartDate: "2026-06-12",
        grade: " s ",
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.certificate.certificateNo, "JAADFA/26102301");
    assert.equal(state.issueInputs.length, 1);
    assert.equal(state.issueInputs[0].studentId, STUDENT_ID);
    assert.equal(state.issueInputs[0].courseId, COURSE_ID);
    assert.equal(state.issueInputs[0].grade, "S");
    assert.ok(state.issueInputs[0].courseStartDate instanceof Date);
    assert.equal(state.issueInputs[0].courseStartDate.toISOString(), "2026-06-12T00:00:00.000Z");
    assert.equal(state.issueInputs[0].issueDate, undefined);

    const withIssueDate = await request(app)
      .post("/api/v1/admin/certificates")
      .set("Origin", ORIGIN)
      .set("Authorization", `Bearer ${token}`)
      .send({
        studentId: STUDENT_ID,
        courseId: COURSE_ID,
        courseStartDate: "2026-06-12",
        issueDate: "2026-12-20",
        grade: "A+",
      });
    assert.equal(withIssueDate.status, 201);
    assert.equal(state.issueInputs[1].issueDate.toISOString(), "2026-12-20T00:00:00.000Z");

    const rejected = await request(app)
      .post("/api/v1/admin/certificates")
      .set("Origin", ORIGIN)
      .set("Authorization", `Bearer ${token}`)
      .send({
        studentId: STUDENT_ID,
        courseId: COURSE_ID,
        courseStartDate: "2026-06-12",
        grade: "S",
        certificateNo: "JAADFA/26999999",
        verifyToken: "A".repeat(32),
      });
    assert.equal(rejected.status, 400);
    assert.equal(rejected.body.success, false);
    assert.equal(state.issueInputs.length, 2);
  });

  it("lists, reads, and revokes certificates with validated revoke input", async () => {
    const { app, state } = buildCertificateAdminApp();
    const token = await login(app);
    const auth = (req) => req.set("Origin", ORIGIN).set("Authorization", `Bearer ${token}`);

    const list = await auth(request(app).get("/api/v1/admin/certificates"));
    assert.equal(list.status, 200);
    assert.equal(list.body.data.certificates.length, 1);
    assert.equal(list.body.data.certificates[0].verifyToken.length, 32);

    const single = await auth(request(app).get(`/api/v1/admin/certificates/${CERTIFICATE_ID}`));
    assert.equal(single.status, 200);
    assert.equal(single.body.data.certificate.fullNameSnapshot, "Saqib Tauqueer");

    const revoke = await auth(
      request(app)
        .post(`/api/v1/admin/certificates/${CERTIFICATE_ID}/revoke`)
        .send({ reason: "  Wrong   grade " })
    );
    assert.equal(revoke.status, 200);
    assert.equal(revoke.body.data.certificate.status, "revoked");
    assert.deepEqual(state.revokeInputs[0], {
      id: CERTIFICATE_ID,
      input: { reason: "Wrong grade" },
    });

    const revokeWithoutBody = await auth(
      request(app).post(`/api/v1/admin/certificates/${CERTIFICATE_ID}/revoke`)
    );
    assert.equal(revokeWithoutBody.status, 200);
    assert.deepEqual(state.revokeInputs[1], { id: CERTIFICATE_ID, input: {} });

    const invalidRevoke = await auth(
      request(app)
        .post(`/api/v1/admin/certificates/${CERTIFICATE_ID}/revoke`)
        .send({ reason: "no" })
    );
    assert.equal(invalidRevoke.status, 400);
    assert.equal(state.revokeInputs.length, 2);

    const wrongMethod = await auth(
      request(app).delete(`/api/v1/admin/certificates/${CERTIFICATE_ID}`)
    );
    assert.equal(wrongMethod.status, 405);

    const wrongRevokeMethod = await auth(
      request(app).get(`/api/v1/admin/certificates/${CERTIFICATE_ID}/revoke`)
    );
    assert.equal(wrongRevokeMethod.status, 405);
  });

  it("maps domain errors from issue and revoke services to HTTP responses", async () => {
    const { app } = buildCertificateAdminApp({
      issueService: {
        async issueCertificate() {
          throw new AppError(
            "Course skills are not configured for certificate issuance",
            400,
            "COURSE_DATA_INCOMPLETE"
          );
        },
      },
      managementService: {
        async getCertificate() {
          throw new AppError("Certificate not found", 404, "CERTIFICATE_NOT_FOUND");
        },
        async revokeCertificate() {
          throw new AppError("Certificate is already revoked", 409, "CERTIFICATE_ALREADY_REVOKED");
        },
      },
    });
    const token = await login(app);
    const auth = (req) => req.set("Origin", ORIGIN).set("Authorization", `Bearer ${token}`);

    const issue = await auth(
      request(app).post("/api/v1/admin/certificates").send({
        studentId: STUDENT_ID,
        courseId: COURSE_ID,
        courseStartDate: "2026-06-12",
        grade: "S",
      })
    );
    assert.equal(issue.status, 400);
    assert.equal(issue.body.message, "Course skills are not configured for certificate issuance");

    const get = await auth(request(app).get(`/api/v1/admin/certificates/${CERTIFICATE_ID}`));
    assert.equal(get.status, 404);
    assert.equal(get.body.message, "Certificate not found");

    const revoke = await auth(
      request(app).post(`/api/v1/admin/certificates/${CERTIFICATE_ID}/revoke`)
    );
    assert.equal(revoke.status, 409);
    assert.equal(revoke.body.message, "Certificate is already revoked");
  });
});
