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
  it("runs full Express middleware pipeline with security headers", async () => {
    const service = createCertificateService({
      connectDb: async () => {},
      repository: {
        async findStudentsByIdentity() {
          return [
            {
              fullName: "Zaid Ahmad",
              fatherName: "Imran Ahmad",
              phone: null,
              courses: [{ name: "Data Analytics", completedAt: "2026-10-01" }],
            },
          ];
        },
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
    assert.ok(res.headers["x-content-type-options"]);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.fullName, "Zaid Ahmad");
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
