import { randomUUID } from "node:crypto";

const REQUEST_ID_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;

function resolveRequestId(headerValue) {
  const incoming = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (typeof incoming === "string" && REQUEST_ID_PATTERN.test(incoming.trim())) {
    return incoming.trim();
  }
  return randomUUID();
}

export function requestIdMiddleware(req, res, next) {
  const requestId = resolveRequestId(req.headers?.["x-request-id"]);
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}
