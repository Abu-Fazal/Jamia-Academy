import assert from "node:assert/strict";
import { describe, it } from "node:test";
import mongoose from "mongoose";
import { runDataIntegrityAudit } from "../services/data-integrity.service.js";

function createIntegrityHarness(overrides = {}) {
  const events = { connect: 0, disconnect: 0 };

  const certificateModel = {
    async countDocuments(filter = {}) {
      if (filter.status === "issued") return 2;
      if (filter.status === "revoked") return 1;
      return 3;
    },
    async distinct(field) {
      if (field === "studentId") {
        return [
          new mongoose.Types.ObjectId("64b000000000000000000001"),
          new mongoose.Types.ObjectId("64b000000000000000000002"),
        ];
      }
      return [new mongoose.Types.ObjectId("64b000000000000000000003")];
    },
    async aggregate() {
      return [];
    },
    ...overrides.certificateModel,
  };

  const studentModel = {
    async countDocuments(filter = {}) {
      if (filter.$or) return 0;
      return 2;
    },
    ...overrides.studentModel,
  };

  const counterModel = {
    async countDocuments(filter = {}) {
      return filter?.sequence ? 0 : 1;
    },
    ...overrides.counterModel,
  };

  const courseModel = {
    async countDocuments(filter = {}) {
      return filter?._id ? 0 : 1;
    },
    ...overrides.courseModel,
  };

  const auditLogModel = {
    async countDocuments() {
      return 5;
    },
  };

  const legacyStudentModel = {
    async countDocuments() {
      return 10;
    },
  };

  return {
    events,
    options: {
      models: {
        Certificate: certificateModel,
        CertificateStudent: studentModel,
        CertificateCounter: counterModel,
        Course: courseModel,
        AuditLog: auditLogModel,
        Student: legacyStudentModel,
        RateLimitHit: {},
      },
      connectDb: async () => {
        events.connect += 1;
      },
      disconnectDb: async () => {
        events.disconnect += 1;
      },
    },
  };
}

describe("data integrity audit service", () => {
  it("passes a consistent database and reports counts", async () => {
    const { options, events } = createIntegrityHarness();

    const result = await runDataIntegrityAudit(options);

    assert.equal(result.ok, true);
    assert.equal(events.connect, 1);
    assert.equal(events.disconnect, 1);
    assert.deepEqual(result.counts, {
      certificates: 3,
      issuedCertificates: 2,
      revokedCertificates: 1,
      students: 2,
      courses: 1,
      auditLogs: 5,
      legacyStudents: 10,
      certificateCounters: 1,
    });
    assert.equal(
      result.checks.find((check) => check.name === "legacyStudentRecords").status,
      "info"
    );
    assert.equal(result.checks.find((check) => check.name === "identityKeyBackfill").count, 0);
  });

  it("fails on duplicates, orphans, invalid counters, and pending identity keys", async () => {
    const { options } = createIntegrityHarness({
      certificateModel: {
        async aggregate(pipeline) {
          if (pipeline[1]?.$group?._id?.studentId) {
            return [];
          }
          return [{ _id: "duplicate", count: 2 }];
        },
        async distinct(field) {
          if (field === "studentId") {
            return [
              new mongoose.Types.ObjectId("64b000000000000000000001"),
              new mongoose.Types.ObjectId("64b000000000000000000002"),
              new mongoose.Types.ObjectId("64b000000000000000000009"),
            ];
          }
          return [new mongoose.Types.ObjectId("64b000000000000000000003")];
        },
      },
      studentModel: {
        async countDocuments(filter = {}) {
          if (filter.$or) return 4;
          return 2;
        },
      },
      counterModel: {
        async countDocuments(filter = {}) {
          return filter?.sequence ? 1 : 2;
        },
      },
    });

    const result = await runDataIntegrityAudit(options);

    assert.equal(result.ok, false);
    const statuses = Object.fromEntries(result.checks.map((check) => [check.name, check.status]));
    assert.equal(statuses.duplicateCertificateNumbers, "error");
    assert.equal(statuses.duplicateVerifyTokens, "error");
    assert.equal(statuses.orphanStudentReferences, "error");
    assert.equal(statuses.orphanCourseReferences, "warning");
    assert.equal(statuses.identityKeyBackfill, "error");
    assert.equal(statuses.negativeCounters, "error");
    assert.equal(result.checks.find((check) => check.name === "orphanStudentReferences").count, 1);
    assert.equal(result.checks.find((check) => check.name === "orphanCourseReferences").count, 1);
  });
});
