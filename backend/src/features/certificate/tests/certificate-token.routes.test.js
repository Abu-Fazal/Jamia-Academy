import assert from "node:assert/strict";
import { describe, it } from "node:test";
import request from "supertest";
import { createApp } from "../../../bootstrap/app.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { createCertificateController } from "../certificate.controller.js";

const ORIGIN = "http://localhost:5173";
const VERIFY_TOKEN = "AbCdEfGhIjKlMnOpQrStUvWxYz012345";

function buildTokenRouteApp({ lookupResult, lookupError } = {}) {
  const state = { tokens: [] };

  const tokenLookupService = {
    async lookupByToken(token) {
      state.tokens.push(token);
      if (lookupError) {
        throw lookupError;
      }
      return (
        lookupResult || {
          certificateNo: "JAADFA/26102301",
          registrationNo: "DL08/0036825",
          fullName: "Saqib Tauqueer",
          fatherName: "Mohammad Tauqueer",
          courseName: "Advanced Diploma in Financial Accounting",
          durationMonths: 6,
          skills: ["Tally Prime", "GST"],
          grade: "S",
          status: "issued",
          revokedAt: null,
        }
      );
    },
  };

  const app = createApp({
    certificateController: createCertificateController({
      service: {
        async verifyCertificate() {
          return { verified: false, message: "not used" };
        },
      },
      tokenLookupService,
    }),
  });

  return { app, state };
}

describe("public certificate token lookup route", () => {
  it("returns certificate metadata for a valid verify token", async () => {
    const { app, state } = buildTokenRouteApp();

    const res = await request(app)
      .get(`/api/v1/certificates/token/${VERIFY_TOKEN}`)
      .set("Origin", ORIGIN);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.certificate.certificateNo, "JAADFA/26102301");
    assert.equal(res.body.data.certificate.fullName, "Saqib Tauqueer");
    assert.equal(res.headers["access-control-allow-origin"], ORIGIN);
    assert.deepEqual(state.tokens, [VERIFY_TOKEN]);
  });

  it("rejects malformed tokens and maps not-found or revoked service results safely", async () => {
    const { app: invalidApp, state: invalidState } = buildTokenRouteApp();
    const invalid = await request(invalidApp)
      .get("/api/v1/certificates/token/short-token")
      .set("Origin", ORIGIN);
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.success, false);
    assert.equal(invalidState.tokens.length, 0);

    const { app: missingApp } = buildTokenRouteApp({
      lookupError: new AppError("Certificate not found", 404, "CERTIFICATE_NOT_FOUND"),
    });
    const missing = await request(missingApp)
      .get(`/api/v1/certificates/token/${VERIFY_TOKEN}`)
      .set("Origin", ORIGIN);
    assert.equal(missing.status, 404);
    assert.equal(missing.body.message, "Certificate not found");

    const { app: revokedApp } = buildTokenRouteApp({
      lookupResult: {
        certificateNo: "JAADFA/26102301",
        status: "revoked",
        revokedAt: new Date("2026-12-15T00:00:00.000Z"),
      },
    });
    const revoked = await request(revokedApp)
      .get(`/api/v1/certificates/token/${VERIFY_TOKEN}`)
      .set("Origin", ORIGIN);
    assert.equal(revoked.status, 200);
    assert.equal(revoked.body.data.certificate.status, "revoked");
  });

  it("enforces CORS and method rules on the token route", async () => {
    const { app } = buildTokenRouteApp();

    const noOrigin = await request(app).get(`/api/v1/certificates/token/${VERIFY_TOKEN}`);
    assert.equal(noOrigin.status, 403);
    assert.equal(noOrigin.body.message, "CORS policy: origin not allowed");

    const wrongMethod = await request(app)
      .post(`/api/v1/certificates/token/${VERIFY_TOKEN}`)
      .set("Origin", ORIGIN);
    assert.equal(wrongMethod.status, 405);
    assert.equal(wrongMethod.body.success, false);
  });
});
