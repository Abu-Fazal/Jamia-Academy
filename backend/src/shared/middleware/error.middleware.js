import { ZodError } from "zod";
import { captureServerException } from "../../config/sentry.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { logger } from "../utils/logger.js";

function formatZodIssues(zodError) {
  return zodError.issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    message: issue.message,
  }));
}

export function errorMiddleware(err, req, res, _next) {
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
        requestId: req?.requestId,
        method: req?.method,
        route: req?.originalUrl,
      },
      "Unhandled server error"
    );
    captureServerException(err, {
      requestId: req?.requestId,
      route: req?.originalUrl,
      method: req?.method,
      statusCode,
    });
  }

  const isOperationalAppError = err instanceof AppError && err.isOperational === true;

  const payload = {
    success: false,
    message: isOperationalAppError
      ? err.message
      : isServerError
        ? "Unable to verify certificate right now. Please try again later."
        : err.message || "Request failed",
  };

  if (isServerError && req?.requestId) {
    payload.requestId = req.requestId;
  }

  if (!isServerError && err?.details) {
    payload.errors = err.details;
  }

  res.status(statusCode).json(payload);
}
