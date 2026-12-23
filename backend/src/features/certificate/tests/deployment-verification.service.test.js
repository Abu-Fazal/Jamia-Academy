import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { verifyDeployment } from "../services/deployment-verification.service.js";

function createResponse(status, body, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    async json() {
      return body;
    },
  };
}

function createHealthyFetch() {
  return async (url) => {
    const pathname = new URL(url).pathname;
    const headers = {
      "content-security-policy": "default-src 'self'",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "x-request-id": "req-1",
    };

    if (pathname === "/") {
      return createResponse(200, { success: true }, headers);
    }
    if (pathname === "/api/health/live") {
      return createResponse(200, { success: true, status: "ok" }, headers);
    }
    if (pathname === "/api/health/ready") {
      return createResponse(
        200,
        { success: true, status: "ready", database: { connected: true } },
        headers
      );
    }
    if (pathname === "/api/v1/certificates/courses") {
      return createResponse(200, { success: true, data: { courses: [] } }, headers);
    }
    if (pathname === "/api/v1/admin") {
      return createResponse(200, { success: true }, headers);
    }
    return createResponse(404, { success: false }, headers);
  };
}

describe("deployment verification service", () => {
  it("passes when endpoints, readiness, and security headers are healthy", async () => {
    const receivedOrigins = [];
    const healthyFetch = createHealthyFetch();
    const result = await verifyDeployment({
      baseUrl: "https://api.example.com/",
      origin: "https://jamiaacademy.in/",
      fetchImpl: async (url, options) => {
        receivedOrigins.push(options?.headers?.Origin);
        return healthyFetch(url, options);
      },
    });

    assert.equal(result.ok, true);
    assert.equal(result.baseUrl, "https://api.example.com");
    assert.equal(result.origin, "https://jamiaacademy.in");
    assert.equal(result.checks.length, 10);
    assert.equal(
      result.checks.every((check) => check.ok),
      true
    );
    assert.equal(
      receivedOrigins.every((origin) => origin === "https://jamiaacademy.in"),
      true
    );
  });

  it("fails when readiness fails or security headers are missing", async () => {
    const result = await verifyDeployment({
      baseUrl: "https://api.example.com",
      fetchImpl: async (url) => {
        const pathname = new URL(url).pathname;
        if (pathname === "/api/health/ready") {
          return createResponse(503, { success: false, status: "not_ready" });
        }
        if (pathname === "/") {
          return createResponse(200, { success: true }, { "x-powered-by": "Express" });
        }
        return createHealthyFetch()(url);
      },
    });

    assert.equal(result.ok, false);
    const failed = result.checks.filter((check) => !check.ok).map((check) => check.name);
    assert.ok(failed.includes("healthReady"));
    assert.ok(failed.includes("header:content-security-policy"));
    assert.ok(failed.includes("header:cache-control"));
    assert.ok(failed.includes("header:x-request-id"));
    assert.ok(failed.includes("header:x-powered-by"));
  });

  it("reports request failures without throwing and rejects invalid URLs", async () => {
    const result = await verifyDeployment({
      baseUrl: "https://api.example.com",
      fetchImpl: async () => {
        throw new Error("network down");
      },
    });
    assert.equal(result.ok, false);
    assert.equal(
      result.checks.every((check) => !check.ok),
      true
    );

    await assert.rejects(() => verifyDeployment({ baseUrl: "not-a-url" }), /http/);
    await assert.rejects(
      () => verifyDeployment({ baseUrl: "https://api.example.com", origin: "not-an-origin" }),
      /origin/
    );
  });
});
