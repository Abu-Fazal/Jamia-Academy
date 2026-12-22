import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../../shared/errors/app-error.js";
import { AuditLog } from "../models/audit-log.model.js";
import {
  buildAuditContext,
  createAuditLogService,
} from "../services/audit-log.service.js";

describe("audit log model", () => {
  it("stores admin actions in append-only audit_logs with query indexes", async () => {
    const log = new AuditLog({
      admin: "jamia-admin",
      adminRole: "admin",
      action: "certificate.issued",
      entityType: "certificate",
      entityId: "c".repeat(24),
      before: null,
      after: { certificateNo: "JAADFA/26102301" },
      ipAddress: "127.0.0.1",
      userAgent: "test-agent",
    });

    assert.equal(await log.validate(), undefined);
    assert.equal(AuditLog.collection.name, "audit_logs");

    const indexNames = AuditLog.schema
      .indexes()
      .map(([, options]) => options?.name)
      .filter(Boolean);
    assert.deepEqual(indexNames.sort(), [
      "idx_audit_log_action",
      "idx_audit_log_created",
      "idx_audit_log_entity",
    ]);
  });

  it("requires admin, action, and entity type", async () => {
    const log = new AuditLog({ admin: "", action: "", entityType: "" });
    const error = await log.validate().catch((validationError) => validationError);

    assert.ok(error);
    assert.ok(error.errors.admin);
    assert.ok(error.errors.action);
    assert.ok(error.errors.entityType);
  });
});

describe("audit log service", () => {
  it("records an audit entry with request context and sanitizes values", async () => {
    const calls = [];
    const createdAt = new Date("2026-12-22T10:00:00.000Z");
    const service = createAuditLogService({
      connectDb: async () => {},
      model: {
        async create(payload) {
          calls.push(payload);
          return {
            _id: "d".repeat(24),
            ...payload,
            createdAt,
          };
        },
      },
    });

    const saved = await service.record({
      action: " certificate.issued ",
      entityType: " certificate ",
      entityId: "c".repeat(24),
      before: null,
      after: { certificateNo: "JAADFA/26102301" },
      context: {
        admin: " jamia-admin ",
        adminRole: "admin",
        ipAddress: "127.0.0.1",
        userAgent: "x".repeat(600),
      },
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].admin, "jamia-admin");
    assert.equal(calls[0].action, "certificate.issued");
    assert.equal(calls[0].entityType, "certificate");
    assert.equal(calls[0].entityId, "c".repeat(24));
    assert.equal(calls[0].userAgent.length, 500);
    assert.equal(saved.id, "d".repeat(24));
    assert.equal(saved.before, null);
    assert.deepEqual(saved.after, { certificateNo: "JAADFA/26102301" });
    assert.equal(saved.createdAt, createdAt);
  });

  it("does not fail the admin action when audit persistence fails", async () => {
    const warnings = [];
    const service = createAuditLogService({
      connectDb: async () => {},
      log: { warn: (...args) => warnings.push(args) },
      model: {
        async create() {
          throw new Error("write failed");
        },
      },
    });

    const saved = await service.record({
      action: "course.deleted",
      entityType: "course",
      entityId: "b".repeat(24),
      context: { admin: "jamia-admin" },
    });

    assert.equal(saved, null);
    assert.equal(warnings.length, 1);
    assert.equal(warnings[0][1], "Failed to write audit log");
  });

  it("lists audit logs newest first with safe filters and pagination", async () => {
    const calls = [];
    let countFilter = null;
    const service = createAuditLogService({
      connectDb: async () => {},
      model: {
        find(filter) {
          const call = { filter };
          calls.push(call);
          return {
            sort(sort) {
              call.sort = sort;
              return this;
            },
            skip(skip) {
              call.skip = skip;
              return this;
            },
            limit(limit) {
              call.limit = limit;
              return this;
            },
            async lean() {
              return [
                {
                  _id: "d".repeat(24),
                  admin: "jamia-admin",
                  action: "certificate.revoked",
                  entityType: "certificate",
                  entityId: "c".repeat(24),
                  before: { status: "issued" },
                  after: { status: "revoked" },
                  ipAddress: "127.0.0.1",
                  userAgent: "test",
                  createdAt: new Date("2026-12-22T10:00:00.000Z"),
                },
              ];
            },
          };
        },
        async countDocuments(filter) {
          countFilter = filter;
          return 1;
        },
      },
    });

    const result = await service.list({
      page: 2,
      limit: 900,
      action: "certificate.revoked",
      entityType: "certificate",
      entityId: "c".repeat(24),
    });

    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].filter, {
      action: "certificate.revoked",
      entityType: "certificate",
      entityId: "c".repeat(24),
    });
    assert.deepEqual(calls[0].sort, { createdAt: -1 });
    assert.equal(calls[0].skip, 100);
    assert.equal(calls[0].limit, 100);
    assert.deepEqual(countFilter, calls[0].filter);
    assert.deepEqual(result.pagination, {
      page: 2,
      limit: 100,
      total: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: true,
    });
    assert.equal(result.logs.length, 1);
    assert.equal(result.logs[0].id, "d".repeat(24));
    assert.equal(result.logs[0].before.status, "issued");
  });

  it("maps list database failures to a safe 503 error", async () => {
    const service = createAuditLogService({
      connectDb: async () => {
        throw new Error("mongodb://secret@host failed");
      },
    });

    await assert.rejects(
      () => service.list(),
      (error) =>
        error instanceof AppError &&
        error.code === "DB_UNAVAILABLE" &&
        error.statusCode === 503 &&
        !error.message.includes("mongodb://")
    );
  });

  it("builds audit context from authenticated admin requests", () => {
    const context = buildAuditContext({
      admin: { sub: "jamia-admin", role: "admin" },
      ip: "::ffff:127.0.0.1",
      get: (header) => (header === "user-agent" ? "Mozilla/5.0" : null),
    });

    assert.deepEqual(context, {
      admin: "jamia-admin",
      adminRole: "admin",
      ipAddress: "::ffff:127.0.0.1",
      userAgent: "Mozilla/5.0",
    });
  });
});
