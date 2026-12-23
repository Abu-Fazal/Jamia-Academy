import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Router } from "express";
import request from "supertest";
import { createApp } from "../../../bootstrap/app.js";

function buildOpsApp({ connectDatabase } = {}) {
  const certificateRouter = Router();
  certificateRouter.get("/boom", () => {
    throw new Error("sensitive internal failure details");
  });

  return createApp({
    certificateRouter,
    adminRouter: Router(),
    connectDatabase:
      connectDatabase ||
      (async () => {
        throw new Error("db offline");
      }),
  });
}

describe("operational endpoints and request tracing", () => {
  it("returns JSON with cache-control no-store and security headers at root", async () => {
    const app = buildOpsApp();
    const res = await request(app).get("/").set("Origin", "http://localhost:5173");

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.headers["cache-control"], "no-store");
    assert.equal(res.headers["x-content-type-options"], "nosniff");
    assert.equal("content-security-policy" in res.headers, true);
    assert.equal("x-powered-by" in res.headers, false);
    assert.match(res.headers["x-request-id"], /^[A-Za-z0-9._-]{1,128}$/);
  });

  it("echoes a valid incoming request id and replaces invalid values", async () => {
    const app = buildOpsApp();

    const echoed = await request(app)
      .get("/api/health/live")
      .set("X-Request-Id", "client-request-123");
    assert.equal(echoed.status, 200);
    assert.equal(echoed.headers["x-request-id"], "client-request-123");
    assert.equal(echoed.body.status, "ok");
    assert.equal(echoed.body.requestId, "client-request-123");

    const replaced = await request(app)
      .get("/api/health/live")
      .set("X-Request-Id", "invalid request id value");
    assert.equal(replaced.status, 200);
    assert.notEqual(replaced.headers["x-request-id"], "invalid request id value");
    assert.match(replaced.headers["x-request-id"], /^[0-9a-f-]{36}$/);
  });

  it("reports not ready with 503 when the database cannot be reached", async () => {
    const app = buildOpsApp();
    const res = await request(app).get("/api/health/ready");

    assert.equal(res.status, 503);
    assert.equal(res.body.success, false);
    assert.equal(res.body.status, "not_ready");
    assert.equal(typeof res.body.uptimeSeconds, "number");
  });

  it("hides internal error details and includes the request id on 500 responses", async () => {
    const app = buildOpsApp();
    const res = await request(app)
      .get("/api/v1/certificates/boom")
      .set("Origin", "http://localhost:5173")
      .set("X-Request-Id", "boom-request-1");

    assert.equal(res.status, 500);
    assert.equal(res.body.success, false);
    assert.equal(res.body.requestId, "boom-request-1");
    assert.equal(JSON.stringify(res.body).includes("sensitive internal"), false);
  });
});
