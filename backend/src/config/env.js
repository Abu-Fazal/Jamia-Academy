import "dotenv/config";
import { z } from "zod";
import { MIN_ADMIN_JWT_SECRET_LENGTH } from "../shared/constants/auth.constants.js";

function optionalTrimmedString(maxLength) {
  return z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.string().trim().min(1).max(maxLength).optional()
  );
}

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z
    .string()
    .trim()
    .refine(
      (val) => val.startsWith("mongodb://") || val.startsWith("mongodb+srv://"),
      "MONGODB_URI must be a valid MongoDB connection string"
    ),
  ADMIN_USERNAME: optionalTrimmedString(80),
  ADMIN_PASSWORD_HASH: optionalTrimmedString(512),
  ADMIN_JWT_SECRET: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z
      .string()
      .trim()
      .min(
        MIN_ADMIN_JWT_SECRET_LENGTH,
        `ADMIN_JWT_SECRET must be at least ${MIN_ADMIN_JWT_SECRET_LENGTH} characters`
      )
      .max(256)
      .optional()
  ),
  ADMIN_TOTP_SECRET: optionalTrimmedString(128),
  SENTRY_DSN: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z
      .string()
      .trim()
      .max(500)
      .refine(
        (value) => value.startsWith("https://") || value.startsWith("http://"),
        "SENTRY_DSN must be a valid http(s) URL"
      )
      .optional()
  ),
  SENTRY_ENVIRONMENT: optionalTrimmedString(60),
  SENTRY_TRACES_SAMPLE_RATE: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z.coerce.number().min(0).max(1).default(0)
  ),
  FRONTEND_ORIGIN: z
    .string()
    .trim()
    .default(
      [
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "https://jamia-academy-product.vercel.app",
        "https://jamiaacademy.in",
        "https://www.jamiaacademy.in",
        "https://jamiaacademy.com",
        "https://www.jamiaacademy.com",
      ].join(",")
    ),
});

function parseOrigins(rawOrigins) {
  return rawOrigins
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid environment configuration: ${details}`);
}

const rawEnv = parsed.data;

if (rawEnv.NODE_ENV === "production" && !rawEnv.MONGODB_URI) {
  throw new Error("MONGODB_URI is required in production environment");
}

export const env = Object.freeze({
  nodeEnv: rawEnv.NODE_ENV,
  isProduction: rawEnv.NODE_ENV === "production",
  isTest: rawEnv.NODE_ENV === "test",
  port: rawEnv.PORT,
  mongodbUri: rawEnv.MONGODB_URI,
  adminUsername: rawEnv.ADMIN_USERNAME || "",
  adminPasswordHash: rawEnv.ADMIN_PASSWORD_HASH || "",
  adminJwtSecret: rawEnv.ADMIN_JWT_SECRET || "",
  adminTotpSecret: rawEnv.ADMIN_TOTP_SECRET || "",
  sentryDsn: rawEnv.SENTRY_DSN || "",
  sentryEnvironment: rawEnv.SENTRY_ENVIRONMENT || "",
  sentryTracesSampleRate: rawEnv.SENTRY_TRACES_SAMPLE_RATE,
  frontendOrigins: Object.freeze(parseOrigins(rawEnv.FRONTEND_ORIGIN)),
});
