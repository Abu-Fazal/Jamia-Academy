import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";

export function isDuplicateKeyError(error) {
  return error?.code === 11000 || error?.cause?.code === 11000;
}

export function toServiceError(error, options = {}) {
  if (error instanceof AppError) {
    return error;
  }

  const {
    duplicateCode = "RESOURCE_CONFLICT",
    duplicateMessage = "A record with these details already exists",
    validationCode = "INVALID_DATA",
    validationMessage = "Invalid request data",
    castCode = "INVALID_IDENTIFIER",
    castMessage = "Invalid identifier",
    unavailableCode = "DB_UNAVAILABLE",
    unavailableMessage = "Service is temporarily unavailable. Please try again later.",
  } = options;

  if (isDuplicateKeyError(error)) {
    return new AppError(duplicateMessage, HTTP_STATUS.CONFLICT, duplicateCode);
  }

  if (error?.name === "ValidationError") {
    return new AppError(validationMessage, HTTP_STATUS.BAD_REQUEST, validationCode);
  }

  if (error?.name === "CastError") {
    return new AppError(castMessage, HTTP_STATUS.BAD_REQUEST, castCode);
  }

  return new AppError(unavailableMessage, HTTP_STATUS.SERVICE_UNAVAILABLE, unavailableCode);
}
