import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import request from "supertest";
import { createApp } from "../../src/bootstrap/app.js";
import { createCertificateController } from "../../src/features/certificate/certificate.controller.js";
import { createCertificateService } from "../../src/features/certificate/certificate.service.js";
import { Student } from "../../src/features/certificate/models/student.model.js";
import {
  hasTestDatabase,
  setupTestDatabase,
  teardownTestDatabase,
} from "../setup/test-database.js";

describe("certificate verification integration", () => {
  async function findVerificationCertificatesByIdentity({
    identityFullName,
    identityFatherName,
  }) {
    const matchesDemoStudent =
      identityFullName === "zaidahmad" && identityFatherName === "imranahmad";
    return {
      certificates: matchesDemoStudent
        ? [
            {
              status: "issued",
              fullNameSnapshot: "Zaid Ahmad",
              fatherNameSnapshot: "Imran Ahmad",
              courseNameSnapshot: "Data Analytics",
              certificateNo: "JADATA/26000001",
              registrationNo: "DL08/0036825",
              durationMonthsSnapshot: 3,
              skillsSnapshot: ["Data Analytics"],
              grade: "S",
              courseStartDate: new Date("2026-07-01T00:00:00.000Z"),
              courseEndDate: new Date("2026-10-01T00:00:00.000Z"),
              issueDate: new Date("2026-10-01T00:00:00.000Z"),
            },
          ]
        : [],
      settings: null,
    };
  }

  it("runs full Express middleware pipeline with security headers", async () => {
    const service = createCertificateService({
      connectDb: async () => {},
      repository: {
        async findStudentsByIdentity() {
          return [
            {
              fullName: "Zaid Ahmad",
              fatherName: "Imran Ahmad",
              courses: [{ name: "Data Analytics", completedAt: "2026-10-01" }],
            },
          ];
        },
        findVerificationCertificatesByIdentity,
      },
    });
    const app = createApp({
      certificateController: createCertificateController({ service }),
    });

    const res = await request(app)
      .post("/api/v1/certificates/verify")
      .set("Origin", "http://localhost:5173")
      .send({
        fullName: "zaid ahmad",
        fatherName: "imran ahmad",
        courseName: "data analytics",
      });

    assert.equal(res.status, 200);
    assert.equal(res.headers["x-powered-by"], undefined);
    assert.equal(res.headers["cache-control"], "no-store");
    assert.ok(res.headers["x-content-type-options"]);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.fullName, "Zaid Ahmad");
    assert.equal(res.body.data.certificate.certificateNo, "JADATA/26000001");
  });

  it("serves direct status and health checks without an Origin header", async () => {
    const app = createApp();

    const root = await request(app).get("/");
    assert.equal(root.status, 200);
    assert.equal(root.body.success, true);

    const health = await request(app).get("/api/health");
    assert.equal(health.status, 200);
    assert.equal(health.body.status, health.body.database.connected ? "ok" : "degraded");
    assert.equal(typeof health.body.uptimeSeconds, "number");
    assert.equal("latencyMs" in health.body.database, true);
  });

  it("allows an allowlisted browser origin on the verification API", async () => {
    const service = createCertificateService({
      connectDb: async () => {},
      repository: {
        async findStudentsByIdentity() {
          return [
            {
              fullName: "Zaid Ahmad",
              fatherName: "Imran Ahmad",
              courses: [{ name: "Data Analytics" }],
            },
          ];
        },
        findVerificationCertificatesByIdentity,
      },
    });
    const app = createApp({
      certificateController: createCertificateController({ service }),
    });

    const res = await request(app)
      .post("/api/v1/certificates/verify")
      .set("Origin", "http://localhost:5173")
      .send({
        fullName: "zaid ahmad",
        fatherName: "imran ahmad",
        courseName: "data analytics",
      });

    assert.equal(res.status, 200);
    assert.equal(res.headers["access-control-allow-origin"], "http://localhost:5173");
  });

  it("blocks a browser origin that is not allowlisted", async () => {
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/certificates/verify")
      .set("Origin", "https://not-allowed.example.com")
      .send({});

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, "CORS policy: origin not allowed");
  });

  it("blocks verification requests that have no Origin header", async () => {
    const app = createApp();

    const res = await request(app)
      .post("/api/v1/certificates/verify")
      .send({ fullName: "Test User", fatherName: "Test Father", courseName: "MS Office" });

    assert.equal(res.status, 403);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, "CORS policy: origin not allowed");
  });

  describe("live test database verification (when TEST_MONGODB_URI is set)", () => {
    let connected = false;

    before(async () => {
      if (hasTestDatabase()) {
        connected = await setupTestDatabase();
      }
    });

    after(async () => {
      if (connected) {
        await teardownTestDatabase();
      }
    });

    it(
      "queries Student model safely against test database",
      { skip: !hasTestDatabase() },
      async () => {
        const app = createApp();
        const count = await Student.countDocuments();
        assert.equal(typeof count, "number");

        const res = await request(app)
          .post("/api/v1/certificates/verify")
          .set("Origin", "http://localhost:5173")
          .send({
          fullName: "Nonexistent Test User",
          fatherName: "Nonexistent Father",
          courseName: "Advanced Excel",
        });

        assert.equal(res.status, 404);
        assert.equal(res.body.success, false);
      }
    );
  });
});
