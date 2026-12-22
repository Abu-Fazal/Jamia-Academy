import rateLimit from "express-rate-limit";
import { env } from "../../config/env.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { createMongoRateLimitStore } from "./mongo-rate-limit.store.js";

function resolveStore(store, fallback) {
  if (store) {
    return store;
  }
  if (env.isTest) {
    return undefined;
  }
  return fallback();
}

export function createVerificationRateLimiter(options = {}) {
  return rateLimit({
    windowMs: options.windowMs ?? 15 * 60 * 1000,
    max: options.max ?? 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    store: resolveStore(options.store, () =>
      createMongoRateLimitStore({ namespace: "certificate-verify" })
    ),
    skip: () => env.isTest && process.env.ENABLE_RATE_LIMIT_IN_TEST !== "true",
    handler(_req, res) {
      res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
        success: false,
        message: "Too many verification requests. Please try again later.",
      });
    },
  });
}

export function createAdminLoginRateLimiter(options = {}) {
  return rateLimit({
    windowMs: options.windowMs ?? 15 * 60 * 1000,
    max: options.max ?? 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    store: resolveStore(options.store, () =>
      createMongoRateLimitStore({ namespace: "admin-login" })
    ),
    skip: () => env.isTest && process.env.ENABLE_RATE_LIMIT_IN_TEST !== "true",
    handler(_req, res) {
      res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
        success: false,
        message: "Too many login attempts. Please try again later.",
      });
    },
  });
}
