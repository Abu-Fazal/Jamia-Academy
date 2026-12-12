import cors from "cors";
import { env } from "./env.js";

function isOriginAllowed(origin) {
  // Strict browser-origin policy: only allowlisted origins may call the
  // verification API. Requests without an Origin header are rejected here.
  if (!origin) {
    return false;
  }
  const normalized = origin.trim().replace(/\/+$/, "");
  return env.frontendOrigins.includes(normalized);
}

export const corsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      callback(null, true);
      return;
    }
    const err = new Error("CORS policy: origin not allowed");
    err.statusCode = 403;
    callback(err);
  },
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type"],
  credentials: false,
  maxAge: 86400,
};

export function createCorsMiddleware() {
  return cors(corsOptions);
}
