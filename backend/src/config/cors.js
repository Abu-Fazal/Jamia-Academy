import cors from "cors";
import { env } from "./env.js";

function isOriginAllowed(origin) {
  // Strict browser-origin policy: only allowlisted origins may call the
  // certificate APIs. Requests without an Origin header are rejected here.
  if (!origin) {
    return false;
  }
  const normalized = origin.trim().replace(/\/+$/, "");
  return env.frontendOrigins.includes(normalized);
}

function buildCorsOptions({ methods, allowedHeaders }) {
  return {
    origin(origin, callback) {
      if (isOriginAllowed(origin)) {
        callback(null, true);
        return;
      }
      const err = new Error("CORS policy: origin not allowed");
      err.statusCode = 403;
      callback(err);
    },
    methods,
    allowedHeaders,
    credentials: false,
    maxAge: 86400,
  };
}

export const corsOptions = buildCorsOptions({
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type"],
});

export const adminCorsOptions = buildCorsOptions({
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
});

export function createCorsMiddleware() {
  return cors(corsOptions);
}

export function createAdminCorsMiddleware() {
  return cors(adminCorsOptions);
}
