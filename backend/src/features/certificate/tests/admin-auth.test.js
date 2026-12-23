import assert from "node:assert/strict";
import { scryptSync } from "node:crypto";
import { describe, it } from "node:test";
import jwt from "jsonwebtoken";
import { z } from "zod";
import {
  ADMIN_JWT_AUDIENCE,
  ADMIN_JWT_ISSUER,
  ADMIN_TOKEN_TTL_SECONDS,
} from "../../../shared/constants/auth.constants.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { createAdminAuthMiddleware } from "../../../shared/middleware/auth.middleware.js";
import { createAdminAuthService } from "../services/admin-auth.service.js";
import { validateAdminLoginInput } from "../validators/admin-auth.validation.js";
import { validateUpdateSettingsInput } from "../validators/settings.validation.js";
import { generateTotpCode, isValidTotpSecret } from "../utils/totp.js";

const TEST_USERNAME = "jamia-admin";
const TEST_PASSWORD = "StrongTestPassword!123";
const TEST_SECRET = "test-admin-jwt-secret-0123456789abcdef";
const SALT = Buffer.from("0123456789abcdef", "utf8");
const PASSWORD_HASH = `scrypt$${SALT.toString("base64url")}$${scryptSync(
  TEST_PASSWORD,
  SALT,
  64
).toString("base64url")}`;

const TEST_TOTP_SECRET = "JBSWY3DPEHPK3PXP";
const TEST_ENV = Object.freeze({
  adminUsername: TEST_USERNAME,
  adminPasswordHash: PASSWORD_HASH,
  adminJwtSecret: TEST_SECRET,
});

function assertAppError(operation, expected) {
  return operation().then(
    () => assert.fail("Expected operation to reject"),
    (error) => {
      assert.ok(error instanceof AppError, `Expected AppError, got ${error?.name}`);
      assert.equal(error.code, expected.code);
      assert.equal(error.statusCode, expected.statusCode);
      if (expected.messageIncludes) {
        assert.ok(error.message.includes(expected.messageIncludes));
      }
      return error;
    }
  );
}

function createMiddlewareHarness(authService) {
  const middleware = createAdminAuthMiddleware({ authService });
  return {
    run(headers = {}) {
      return new Promise((resolve) => {
        const req = { headers };
        middleware(req, {}, (error) => resolve({ error, req }));
      });
    },
  };
}

describe("admin auth validation", () => {
  it("trims login input and rejects missing or extra fields", () => {
    assert.deepEqual(validateAdminLoginInput({ username: "  jamia-admin ", password: "secret" }), {
      username: "jamia-admin",
      password: "secret",
    });
    assert.deepEqual(
      validateAdminLoginInput({ username: " jamia-admin ", password: "secret", totp: " 123456 " }),
      { username: "jamia-admin", password: "secret", totp: "123456" }
    );

    assert.throws(() => validateAdminLoginInput({ username: "admin" }), z.ZodError);
    assert.throws(
      () => validateAdminLoginInput({ username: "admin", password: "secret", totp: "12345" }),
      z.ZodError
    );
    assert.throws(
      () => validateAdminLoginInput({ username: "admin", password: "secret", totp: "abcdef" }),
      z.ZodError
    );
    assert.throws(
      () => validateAdminLoginInput({ username: "admin", password: "secret", role: "admin" }),
      z.ZodError
    );
    assert.throws(
      () => validateAdminLoginInput({ username: "admin", password: "x".repeat(257) }),
      z.ZodError
    );
  });

  it("normalizes settings updates and rejects unsafe or invalid values", () => {
    assert.deepEqual(
      validateUpdateSettingsInput({
        registrationNo: " dl08/0036825 ",
        certificatePrefix: " ja ",
        verificationBaseUrl: "  https://www.jamiaacademy.in/certificate ",
      }),
      {
        registrationNo: "DL08/0036825",
        certificatePrefix: "JA",
        verificationBaseUrl: "https://www.jamiaacademy.in/certificate",
      }
    );

    assert.throws(() => validateUpdateSettingsInput({}), z.ZodError);
    assert.throws(() => validateUpdateSettingsInput({ certificatePrefix: "J" }), z.ZodError);
    assert.throws(
      () =>
        validateUpdateSettingsInput({
          verificationBaseUrl: "javascript:alert(1)",
        }),
      z.ZodError
    );
    assert.throws(
      () =>
        validateUpdateSettingsInput({
          verificationBaseUrl: "https://user:pass@example.com/certificate",
        }),
      z.ZodError
    );
    assert.throws(
      () => validateUpdateSettingsInput({ registrationNo: "DL08/0036825", $set: {} }),
      z.ZodError
    );
  });
});

describe("admin auth service", () => {
  it("logs in with configured credentials and issues a verifiable JWT", async () => {
    const service = createAdminAuthService({ envConfig: TEST_ENV });

    const result = await service.login({
      username: ` ${TEST_USERNAME} `,
      password: TEST_PASSWORD,
    });

    assert.equal(result.tokenType, "Bearer");
    assert.equal(result.expiresIn, ADMIN_TOKEN_TTL_SECONDS);
    assert.equal(result.accessToken.split(".").length, 3);

    const payload = service.verifyToken(result.accessToken);
    assert.equal(payload.sub, TEST_USERNAME);
    assert.equal(payload.role, "admin");
    assert.equal(typeof payload.exp, "number");
    assert.equal(typeof payload.iat, "number");

    const decoded = jwt.decode(result.accessToken);
    assert.equal(decoded.iss, ADMIN_JWT_ISSUER);
    assert.equal(decoded.aud, ADMIN_JWT_AUDIENCE);
  });

  it("rejects wrong credentials with a generic 401 error", async () => {
    const service = createAdminAuthService({ envConfig: TEST_ENV });

    await assertAppError(
      () => service.login({ username: TEST_USERNAME, password: "wrong-password" }),
      { code: "INVALID_ADMIN_CREDENTIALS", statusCode: 401, messageIncludes: "Invalid username" }
    );

    await assertAppError(
      () => service.login({ username: "other-admin", password: TEST_PASSWORD }),
      { code: "INVALID_ADMIN_CREDENTIALS", statusCode: 401 }
    );
  });

  it("supports optional TOTP two-factor authentication", async () => {
    assert.equal(isValidTotpSecret(TEST_TOTP_SECRET), true);
    assert.equal(isValidTotpSecret("short"), false);

    const code = generateTotpCode(TEST_TOTP_SECRET);
    const totpEnv = { ...TEST_ENV, adminTotpSecret: TEST_TOTP_SECRET };
    const service = createAdminAuthService({ envConfig: totpEnv });

    assert.deepEqual(service.getLoginConfig(), { totpRequired: true });

    const loggedIn = await service.login({
      username: TEST_USERNAME,
      password: TEST_PASSWORD,
      totp: code,
    });
    assert.equal(service.verifyToken(loggedIn.accessToken).role, "admin");

    const currentCode = code;
    await assertAppError(
      () => service.login({ username: TEST_USERNAME, password: TEST_PASSWORD }),
      { code: "INVALID_ADMIN_TOTP", statusCode: 401, messageIncludes: "Invalid authenticator" }
    );
    await assertAppError(
      () =>
        service.login({
          username: TEST_USERNAME,
          password: TEST_PASSWORD,
          totp: currentCode === "000000" ? "111111" : "000000",
        }),
      { code: "INVALID_ADMIN_TOTP", statusCode: 401 }
    );

    const invalidTotpEnv = { ...TEST_ENV, adminTotpSecret: "not-valid-base32!" };
    const invalidService = createAdminAuthService({ envConfig: invalidTotpEnv });
    await assertAppError(
      () => invalidService.login({ username: TEST_USERNAME, password: TEST_PASSWORD }),
      { code: "ADMIN_AUTH_NOT_CONFIGURED", statusCode: 503 }
    );
  });

  it("returns 503 when admin auth configuration is missing or invalid", async () => {
    const cases = [
      {},
      { ...TEST_ENV, adminUsername: "" },
      { ...TEST_ENV, adminPasswordHash: "plain-text-password" },
      { ...TEST_ENV, adminPasswordHash: "scrypt$bad$hash" },
      { ...TEST_ENV, adminJwtSecret: "too-short" },
      { ...TEST_ENV, adminTotpSecret: "not-valid-base32!" },
    ];

    for (const envConfig of cases) {
      const service = createAdminAuthService({ envConfig });
      await assertAppError(
        () => service.login({ username: TEST_USERNAME, password: TEST_PASSWORD }),
        { code: "ADMIN_AUTH_NOT_CONFIGURED", statusCode: 503 }
      );
      assert.throws(
        () => service.verifyToken("some-token"),
        (error) => error instanceof AppError && error.code === "ADMIN_AUTH_NOT_CONFIGURED"
      );
    }
  });

  it("rejects missing, expired, malformed, and wrong-role tokens", () => {
    const service = createAdminAuthService({ envConfig: TEST_ENV });

    const badTokens = [
      "",
      "not-a-jwt",
      jwt.sign({ sub: TEST_USERNAME, role: "admin" }, "wrong-secret-0123456789abcdefghij", {
        algorithm: "HS256",
        issuer: ADMIN_JWT_ISSUER,
        audience: ADMIN_JWT_AUDIENCE,
        expiresIn: 60,
      }),
      jwt.sign({ sub: TEST_USERNAME, role: "admin" }, TEST_SECRET, {
        algorithm: "HS256",
        issuer: ADMIN_JWT_ISSUER,
        audience: ADMIN_JWT_AUDIENCE,
        expiresIn: -10,
      }),
      jwt.sign({ sub: TEST_USERNAME, role: "student" }, TEST_SECRET, {
        algorithm: "HS256",
        issuer: ADMIN_JWT_ISSUER,
        audience: ADMIN_JWT_AUDIENCE,
        expiresIn: 60,
      }),
      jwt.sign({ sub: TEST_USERNAME, role: "admin" }, TEST_SECRET, {
        algorithm: "HS256",
        issuer: "other-issuer",
        audience: ADMIN_JWT_AUDIENCE,
        expiresIn: 60,
      }),
    ];

    for (const token of badTokens) {
      assert.throws(
        () => service.verifyToken(token),
        (error) =>
          error instanceof AppError &&
          error.code === "INVALID_ADMIN_TOKEN" &&
          error.statusCode === 401
      );
    }
  });
});

describe("admin auth middleware", () => {
  it("requires a single Bearer token and attaches verified admin claims", async () => {
    const authService = {
      verifyToken(token) {
        if (token !== "valid-token") {
          throw new AppError("Invalid or expired admin token", 401, "INVALID_ADMIN_TOKEN");
        }
        return { sub: TEST_USERNAME, role: "admin" };
      },
    };
    const harness = createMiddlewareHarness(authService);

    const missing = await harness.run({});
    assert.equal(missing.error.code, "ADMIN_AUTH_REQUIRED");
    assert.equal(missing.error.statusCode, 401);

    for (const header of ["Token valid-token", "Bearer", "Bearer a b", "Bearer "]) {
      const malformed = await harness.run({ authorization: header });
      assert.equal(malformed.error.code, "ADMIN_AUTH_REQUIRED");
    }

    const valid = await harness.run({ authorization: "Bearer valid-token" });
    assert.equal(valid.error, undefined);
    assert.deepEqual(valid.req.admin, { sub: TEST_USERNAME, role: "admin" });

    const invalid = await harness.run({ authorization: "Bearer wrong-token" });
    assert.equal(invalid.error.code, "INVALID_ADMIN_TOKEN");
    assert.equal(invalid.error.statusCode, 401);
  });
});
