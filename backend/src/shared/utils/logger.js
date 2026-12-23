import pino from "pino";
import pinoHttp from "pino-http";
import { env } from "../../config/env.js";

export const logger = pino({
  level: env.isProduction ? "info" : "debug",
  enabled: !env.isTest,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "req.body",
      "req.body.fullName",
      "req.body.fatherName",
      "req.body.courseName",
      "*.password",
      "*.token",
      "*.mongodbUri",
    ],
    censor: "[REDACTED]",
  },
});

export function createHttpLogger() {
  return pinoHttp({
    logger,
    autoLogging: !env.isTest,
    customProps(req) {
      return { requestId: req.requestId };
    },
    serializers: {
      req(req) {
        return {
          method: req.method,
          url: req.url,
          requestId: req.requestId,
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  });
}
