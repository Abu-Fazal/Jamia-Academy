import { randomBytes } from "node:crypto";
import { VERIFY_TOKEN_PATTERN } from "../certificate.constants.js";

const MIN_TOKEN_BYTES = 24;
const MAX_TOKEN_BYTES = 96;
const DEFAULT_TOKEN_BYTES = 24;

export function createCertificateTokenService({
  randomBytesImpl = randomBytes,
  byteLength = DEFAULT_TOKEN_BYTES,
} = {}) {
  if (typeof randomBytesImpl !== "function") {
    throw new TypeError("randomBytesImpl must be a function");
  }

  if (
    !Number.isInteger(byteLength) ||
    byteLength < MIN_TOKEN_BYTES ||
    byteLength > MAX_TOKEN_BYTES
  ) {
    throw new TypeError(
      `Token byte length must be a whole number between ${MIN_TOKEN_BYTES} and ${MAX_TOKEN_BYTES}`
    );
  }

  return {
    generateToken() {
      const bytes = randomBytesImpl(byteLength);
      if (!bytes || typeof bytes.toString !== "function") {
        throw new Error("Token generator did not return a byte buffer");
      }

      const token = bytes.toString("base64url");
      if (!VERIFY_TOKEN_PATTERN.test(token)) {
        throw new Error("Generated verification token format is invalid");
      }

      return token;
    },
  };
}
