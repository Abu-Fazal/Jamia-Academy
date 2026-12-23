import { createHmac, timingSafeEqual } from "node:crypto";

export const TOTP_DIGITS = 6;
export const TOTP_PERIOD_SECONDS = 30;
export const TOTP_WINDOW_STEPS = 1;
export const MIN_TOTP_SECRET_BYTES = 10;
export const MAX_TOTP_SECRET_LENGTH = 128;

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const BASE32_LOOKUP = new Map(
  Array.from(BASE32_ALPHABET).map((character, index) => [character, index])
);
const TOTP_CODE_PATTERN = /^\d{6}$/;

export function normalizeTotpSecret(secret) {
  if (typeof secret !== "string") {
    return "";
  }
  return secret.replace(/[\s-]/g, "").replace(/=+$/g, "").toUpperCase();
}

export function decodeBase32(secret) {
  const normalized = normalizeTotpSecret(secret);
  if (!normalized) {
    return Buffer.alloc(0);
  }

  let buffer = 0;
  let bitsLeft = 0;
  const bytes = [];

  for (const character of normalized) {
    const value = BASE32_LOOKUP.get(character);
    if (value === undefined) {
      return Buffer.alloc(0);
    }
    buffer = (buffer << 5) | value;
    bitsLeft += 5;
    if (bitsLeft >= 8) {
      bitsLeft -= 8;
      bytes.push((buffer >>> bitsLeft) & 0xff);
    }
  }

  return Buffer.from(bytes);
}

export function isValidTotpSecret(secret) {
  if (typeof secret !== "string" || secret.length > MAX_TOTP_SECRET_LENGTH) {
    return false;
  }
  const decoded = decodeBase32(secret);
  return decoded.length >= MIN_TOTP_SECRET_BYTES;
}

function hotp(secretBuffer, counter) {
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", secretBuffer).update(counterBuffer).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 10 ** TOTP_DIGITS).padStart(TOTP_DIGITS, "0");
}

export function generateTotpCode(secret, { timestamp = Date.now() } = {}) {
  const secretBuffer = decodeBase32(secret);
  if (secretBuffer.length < MIN_TOTP_SECRET_BYTES) {
    throw new Error("TOTP secret is not valid");
  }
  const counter = Math.floor(timestamp / 1000 / TOTP_PERIOD_SECONDS);
  return hotp(secretBuffer, counter);
}

function safeEqualCode(left, right) {
  const leftDigest = createHmac("sha256", "totp-compare").update(left, "utf8").digest();
  const rightDigest = createHmac("sha256", "totp-compare").update(right, "utf8").digest();
  return timingSafeEqual(leftDigest, rightDigest);
}

export function verifyTotpCode(
  code,
  secret,
  {
    timestamp = Date.now(),
    windowSteps = TOTP_WINDOW_STEPS,
    periodSeconds = TOTP_PERIOD_SECONDS,
  } = {}
) {
  const normalizedCode = typeof code === "string" ? code.trim() : "";
  if (!TOTP_CODE_PATTERN.test(normalizedCode)) {
    return false;
  }

  const secretBuffer = decodeBase32(secret);
  if (secretBuffer.length < MIN_TOTP_SECRET_BYTES) {
    return false;
  }

  const currentCounter = Math.floor(timestamp / 1000 / periodSeconds);
  for (let offset = -windowSteps; offset <= windowSteps; offset += 1) {
    const counter = currentCounter + offset;
    if (counter < 0) {
      continue;
    }
    if (safeEqualCode(normalizedCode, hotp(secretBuffer, counter))) {
      return true;
    }
  }
  return false;
}
