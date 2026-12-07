import { ZodError } from "zod";
import { HTTP_STATUS } from "../constants/http-status.js";
import { logger } from "../utils/logger.js";

function formatZodIssues(zodError) {
  return zodError.issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    message: issue.message,
  }));
}

export function errorMiddleware(err, _req, res, _next) {
  if (err instanceof ZodError) {
    res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: "Invalid request data",
      errors: formatZodIssues(err),
    });
    return;
  }

  if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
    res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      message: "Invalid JSON payload",
    });
    return;
  }

  if (err?.type === "entity.too.large") {
    res.status(HTTP_STATUS.PAYLOAD_TOO_LARGE).json({
      success: false,
      message: "Request payload is too large",
    });
    return;
  }

  if (
    err?.name === "MongooseError" ||
    err?.name === "MongoNetworkError" ||
    err?.message?.includes("buffering timed out")
  ) {
    res.status(HTTP_STATUS.SERVICE_UNAVAILABLE).json({
      success: false,
      message: "Service temporarily unavailable (database offline)",
    });
    return;
  }

  const statusCode =
    err?.statusCode && Number.isInteger(err.statusCode)
      ? err.statusCode
      : HTTP_STATUS.INTERNAL_SERVER_ERROR;

  const isServerError = statusCode >= HTTP_STATUS.INTERNAL_SERVER_ERROR;

  if (isServerError) {
    logger.error(
      {
        errName: err?.name || "Error",
        errMessage: err?.message || "Unexpected error",
        statusCode,
      },
      "Unhandled server error"
    );
  }

  const payload = {
    success: false,
    message: isServerError
      ? "Unable to verify certificate right now. Please try again later."
      : err.message || "Request failed",
  };

  if (!isServerError && err?.details) {
    payload.errors = err.details;
  }

  res.status(statusCode).json(payload);
}
