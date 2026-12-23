import { createHash, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import jwt from "jsonwebtoken";
import { env } from "../../../config/env.js";
import {
  ADMIN_JWT_ALGORITHM,
  ADMIN_JWT_AUDIENCE,
  ADMIN_JWT_ISSUER,
  ADMIN_JWT_ROLE,
  ADMIN_PASSWORD_HASH_PREFIX,
  ADMIN_PASSWORD_KEY_LENGTH,
  ADMIN_PASSWORD_MIN_HASH_BYTES,
  ADMIN_PASSWORD_SALT_BYTES,
  ADMIN_TOKEN_TTL_SECONDS,
  MAX_ADMIN_PASSWORD_LENGTH,
  MIN_ADMIN_JWT_SECRET_LENGTH,
} from "../../../shared/constants/auth.constants.js";
import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { isValidTotpSecret, verifyTotpCode } from "../utils/totp.js";

const scryptAsync = promisify(scryptCallback);
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

function parsePasswordHash(storedHash) {
  if (typeof storedHash !== "string") {
    return null;
  }

  const parts = storedHash.trim().split("$");
  if (parts.length !== 3 || parts[0] !== ADMIN_PASSWORD_HASH_PREFIX) {
    return null;
  }

  const [, saltPart, hashPart] = parts;
  if (!BASE64URL_PATTERN.test(saltPart) || !BASE64URL_PATTERN.test(hashPart)) {
    return null;
  }

  const salt = Buffer.from(saltPart, "base64url");
  const hash = Buffer.from(hashPart, "base64url");

  if (
    salt.length < ADMIN_PASSWORD_SALT_BYTES ||
    hash.length < ADMIN_PASSWORD_MIN_HASH_BYTES ||
    hash.length > ADMIN_PASSWORD_KEY_LENGTH
  ) {
    return null;
  }

  return { salt, hash };
}

function safeEqualText(left, right) {
  const leftDigest = createHash("sha256").update(String(left), "utf8").digest();
  const rightDigest = createHash("sha256").update(String(right), "utf8").digest();
  return timingSafeEqual(leftDigest, rightDigest);
}

function resolveAuthConfig(envConfig) {
  const username =
    typeof envConfig?.adminUsername === "string" ? envConfig.adminUsername.trim() : "";
  const passwordRecord = parsePasswordHash(envConfig?.adminPasswordHash);
  const jwtSecret = typeof envConfig?.adminJwtSecret === "string" ? envConfig.adminJwtSecret : "";
  const rawTotpSecret =
    typeof envConfig?.adminTotpSecret === "string" ? envConfig.adminTotpSecret.trim() : "";

  if (
    !username ||
    !passwordRecord ||
    jwtSecret.length < MIN_ADMIN_JWT_SECRET_LENGTH ||
    (rawTotpSecret.length > 0 && !isValidTotpSecret(rawTotpSecret))
  ) {
    return null;
  }

  return { username, passwordRecord, jwtSecret, totpSecret: rawTotpSecret || "" };
}

export function getAdminAuthConfigStatus(envConfig = env) {
  const username =
    typeof envConfig?.adminUsername === "string" ? envConfig.adminUsername.trim() : "";
  const rawPasswordHash = envConfig?.adminPasswordHash;
  const passwordRecord = parsePasswordHash(rawPasswordHash);
  const jwtSecret = typeof envConfig?.adminJwtSecret === "string" ? envConfig.adminJwtSecret : "";
  const jwtSecretValid = jwtSecret.length >= MIN_ADMIN_JWT_SECRET_LENGTH;
  const rawTotpSecret =
    typeof envConfig?.adminTotpSecret === "string" ? envConfig.adminTotpSecret.trim() : "";
  const totpConfigured = rawTotpSecret.length > 0;
  const totpValid = !totpConfigured || isValidTotpSecret(rawTotpSecret);

  return {
    configured: Boolean(username && passwordRecord && jwtSecretValid && totpValid),
    usernameConfigured: Boolean(username),
    passwordHashConfigured:
      typeof rawPasswordHash === "string" && rawPasswordHash.trim().length > 0,
    passwordHashValid: Boolean(passwordRecord),
    jwtSecretConfigured: jwtSecret.length > 0,
    jwtSecretValid,
    totpConfigured,
    totpValid,
  };
}

function authNotConfiguredError() {
  return new AppError(
    "Admin authentication is not configured",
    HTTP_STATUS.SERVICE_UNAVAILABLE,
    "ADMIN_AUTH_NOT_CONFIGURED"
  );
}

function invalidTokenError() {
  return new AppError(
    "Invalid or expired admin token",
    HTTP_STATUS.UNAUTHORIZED,
    "INVALID_ADMIN_TOKEN"
  );
}

export function createAdminAuthService({ envConfig = env, jwtImpl = jwt } = {}) {
  return {
    getLoginConfig() {
      const status = getAdminAuthConfigStatus(envConfig);
      return {
        totpRequired: Boolean(status.totpConfigured && status.totpValid),
      };
    },

    async login({ username, password, totp } = {}) {
      const config = resolveAuthConfig(envConfig);
      if (!config) {
        throw authNotConfiguredError();
      }

      const normalizedUsername = typeof username === "string" ? username.trim() : "";
      const passwordInput = typeof password === "string" ? password : "";

      let passwordMatches = false;
      if (passwordInput.length > 0 && passwordInput.length <= MAX_ADMIN_PASSWORD_LENGTH) {
        const derivedKey = await scryptAsync(
          passwordInput,
          config.passwordRecord.salt,
          config.passwordRecord.hash.length
        );
        passwordMatches =
          derivedKey.length === config.passwordRecord.hash.length &&
          timingSafeEqual(derivedKey, config.passwordRecord.hash);
      }

      const usernameMatches = safeEqualText(normalizedUsername, config.username);
      if (!usernameMatches || !passwordMatches) {
        throw new AppError(
          "Invalid username or password",
          HTTP_STATUS.UNAUTHORIZED,
          "INVALID_ADMIN_CREDENTIALS"
        );
      }

      if (config.totpSecret && !verifyTotpCode(totp, config.totpSecret)) {
        throw new AppError(
          "Invalid authenticator code",
          HTTP_STATUS.UNAUTHORIZED,
          "INVALID_ADMIN_TOTP"
        );
      }

      const accessToken = jwtImpl.sign(
        { sub: config.username, role: ADMIN_JWT_ROLE },
        config.jwtSecret,
        {
          algorithm: ADMIN_JWT_ALGORITHM,
          expiresIn: ADMIN_TOKEN_TTL_SECONDS,
          issuer: ADMIN_JWT_ISSUER,
          audience: ADMIN_JWT_AUDIENCE,
        }
      );

      return {
        accessToken,
        tokenType: "Bearer",
        expiresIn: ADMIN_TOKEN_TTL_SECONDS,
      };
    },

    verifyToken(token) {
      const config = resolveAuthConfig(envConfig);
      if (!config) {
        throw authNotConfiguredError();
      }

      if (typeof token !== "string" || token.trim().length === 0) {
        throw invalidTokenError();
      }

      let payload;
      try {
        payload = jwtImpl.verify(token, config.jwtSecret, {
          algorithms: [ADMIN_JWT_ALGORITHM],
          issuer: ADMIN_JWT_ISSUER,
          audience: ADMIN_JWT_AUDIENCE,
        });
      } catch {
        throw invalidTokenError();
      }

      if (
        !payload ||
        typeof payload !== "object" ||
        typeof payload.sub !== "string" ||
        payload.role !== ADMIN_JWT_ROLE
      ) {
        throw invalidTokenError();
      }

      return {
        sub: payload.sub,
        role: payload.role,
        iat: payload.iat,
        exp: payload.exp,
      };
    },
  };
}
