import assert from "node:assert/strict";
import { describe, it } from "node:test";
import request from "supertest";
import { createApp } from "../../../bootstrap/app.js";
import { createVerificationRateLimiter } from "../../../shared/middleware/rate-limit.middleware.js";
import { createCertificateController } from "../certificate.controller.js";
import { CERTIFICATE_MESSAGES } from "../certificate.constants.js";
import { createCertificateService } from "../certificate.service.js";

function buildTestApp({
  records = [
    {
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      phone: "9876543210",
      courses: [{ name: "Advanced Excel", completedAt: "2026-10-15" }],
    },
  ],
  connectDb = async () => {},
  rateLimiter,
} = {}) {
  const service = createCertificateService({
    connectDb,
    repository: {
      async findStudentsByIdentity({ normalizedFullName, normalizedFatherName }) {
        return records.filter(
          (r) =>
            r.fullName.toLowerCase() === normalizedFullName &&
            r.fatherName.toLowerCase() === normalizedFatherName
        );
      },
    },
  });
  const controller = createCertificateController({ service });
  return createApp({ certificateController: controller, rateLimiter });
}

describe("certificate.routes", () => {
  it("GET / returns 200 running message", async () => {
    const app = buildTestApp();
    const res = await request(app).get("/").set("Origin", "http://localhost:5173");
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
  });

  it("GET /api/health returns 200 ok", async () => {
    const app = buildTestApp();
    const res = await request(app).get("/api/health").set("Origin", "http://localhost:5173");
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.status, "ok");
  });

  it("POST /api/v1/certificates/verify returns 200 without leaking private fields", async () => {
    const app = buildTestApp();
    const res = await request(app)
      .post("/api/v1/certificates/verify")
      .set("Origin", "http://localhost:5173")
      .send({
        fullName: "Rahul Kumar",
        fatherName: "Mohammad Kumar",
        courseName: "Advanced Excel",
        phone: "",
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.data, {
      fullName: "Rahul Kumar",
      courseName: "Advanced Excel",
    });
    assert.equal("phone" in res.body.data, false);
    assert.equal("fatherName" in res.body.data, false);
    assert.equal("_id" in res.body.data, false);
  });

  it("returns 404 when student or course record does not exist", async () => {
    const app = buildTestApp();
    const res = await request(app)
      .post("/api/v1/certificates/verify")
      .set("Origin", "http://localhost:5173")
      .send({
        fullName: "Unknown Student",
        fatherName: "Unknown Father",
        courseName: "Advanced Excel",
      });

    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, CERTIFICATE_MESSAGES.NOT_FOUND);
  });

  it("returns 400 for missing required fields or invalid optional phone", async () => {
    const app = buildTestApp();

    const missingRes = await request(app)
      .post("/api/v1/certificates/verify")
      .set("Origin", "http://localhost:5173")
      .send({
        fullName: "Rahul Kumar",
      });
    assert.equal(missingRes.status, 400);
    assert.equal(missingRes.body.success, false);

    const badPhoneRes = await request(app)
      .post("/api/v1/certificates/verify")
      .set("Origin", "http://localhost:5173")
      .send({
        fullName: "Rahul Kumar",
        fatherName: "Mohammad Kumar",
        courseName: "Advanced Excel",
        phone: "12345",
      });
    assert.equal(badPhoneRes.status, 400);
    assert.equal(badPhoneRes.body.success, false);
  });

  it("rejects extra fields, NoSQL operators, and malformed JSON", async () => {
    const app = buildTestApp();

    const extraRes = await request(app)
      .post("/api/v1/certificates/verify")
      .set("Origin", "http://localhost:5173")
      .send({
      fullName: "Rahul Kumar",
      fatherName: "Mohammad Kumar",
      courseName: "Advanced Excel",
      $ne: "",
    });
    assert.equal(extraRes.status, 400);

    const badJsonRes = await request(app)
      .post("/api/v1/certificates/verify")
      .set("Origin", "http://localhost:5173")
      .set("Content-Type", "application/json")
      .send('{"fullName": "Rahul"');
    assert.equal(badJsonRes.status, 400);
    assert.equal(badJsonRes.body.message, "Invalid JSON payload");
  });

  it("returns 503 with safe message on database failure", async () => {
    const app = buildTestApp({
      connectDb: async () => {
        throw new Error("mongodb+srv://secret:password@cluster.mongodb.net failed");
      },
    });

    const res = await request(app)
      .post("/api/v1/certificates/verify")
      .set("Origin", "http://localhost:5173")
      .send({
        fullName: "Rahul Kumar",
        fatherName: "Mohammad Kumar",
        courseName: "Advanced Excel",
      });

    assert.equal(res.status, 503);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message.includes("mongodb+srv"), false);
  });

  it("enforces rate limiting with 429 status", async () => {
    const prevFlag = process.env.ENABLE_RATE_LIMIT_IN_TEST;
    process.env.ENABLE_RATE_LIMIT_IN_TEST = "true";
    try {
      const limiter = createVerificationRateLimiter({ windowMs: 60_000, max: 2 });
      const app = buildTestApp({ rateLimiter: limiter });
      const payload = {
        fullName: "Rahul Kumar",
        fatherName: "Mohammad Kumar",
        courseName: "Advanced Excel",
      };

      const r1 = await request(app)
        .post("/api/v1/certificates/verify")
        .set("Origin", "http://localhost:5173")
        .send(payload);
      const r2 = await request(app)
        .post("/api/v1/certificates/verify")
        .set("Origin", "http://localhost:5173")
        .send(payload);
      const r3 = await request(app)
        .post("/api/v1/certificates/verify")
        .set("Origin", "http://localhost:5173")
        .send(payload);

      assert.equal(r1.status, 200);
      assert.equal(r2.status, 200);
      assert.equal(r3.status, 429);
      assert.equal(r3.body.success, false);
    } finally {
      if (prevFlag === undefined) {
        delete process.env.ENABLE_RATE_LIMIT_IN_TEST;
      } else {
        process.env.ENABLE_RATE_LIMIT_IN_TEST = prevFlag;
      }
    }
  });

  it("returns 405 when GET is used on /api/v1/certificates/verify", async () => {
    const app = buildTestApp();
    const res = await request(app)
      .get("/api/v1/certificates/verify")
      .set("Origin", "http://localhost:5173");
    assert.equal(res.status, 405);
    assert.equal(res.body.success, false);
  });

  it("returns 404 for unknown routes", async () => {
    const app = buildTestApp();
    const res = await request(app)
      .get("/api/nonexistent")
      .set("Origin", "http://localhost:5173");
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });
});
