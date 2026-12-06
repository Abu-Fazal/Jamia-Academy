import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";

export function notFoundMiddleware(_req, _res, next) {
  next(new AppError("Route not found", HTTP_STATUS.NOT_FOUND, "ROUTE_NOT_FOUND"));
}
