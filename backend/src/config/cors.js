import cors from "cors";
import { env } from "./env.js";

function isSameOrigin(origin, req) {
  const requestHost = req.get("x-forwarded-host") || req.get("host");
  if (!requestHost) {
    return false;
  }
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === requestHost.split(",")[0].trim();
  } catch {
    return false;
  }
}

function isOriginAllowed(origin, req) {
  if (!origin) {
    return true;
  }
  const normalized = origin.trim().replace(/\/+$/, "");
  if (env.frontendOrigins.includes(normalized)) {
    return true;
  }
  return Boolean(req && isSameOrigin(normalized, req));
}

export const corsOptions = {
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type"],
  credentials: false,
  maxAge: 86400,
};

export function createCorsMiddleware() {
  return cors((req, callback) => {
    const origin = req.get("origin");
    if (isOriginAllowed(origin, req)) {
      callback(null, { ...corsOptions, origin: true });
      return;
    }
    const err = new Error("CORS policy: origin not allowed");
    err.statusCode = 403;
    callback(err);
  });
}
