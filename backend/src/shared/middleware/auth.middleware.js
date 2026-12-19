import { HTTP_STATUS } from "../constants/http-status.js";
import { AppError } from "../errors/app-error.js";
import { createAdminAuthService } from "../../features/certificate/services/admin-auth.service.js";

function extractBearerToken(authorizationHeader) {
  if (typeof authorizationHeader !== "string") {
    return null;
  }

  const parts = authorizationHeader.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== "bearer") {
    return null;
  }

  return parts[1] || null;
}

export function createAdminAuthMiddleware({ authService = createAdminAuthService() } = {}) {
  return function adminAuthMiddleware(req, _res, next) {
    const token = extractBearerToken(req.headers?.authorization);

    if (!token) {
      next(
        new AppError(
          "Admin authentication is required",
          HTTP_STATUS.UNAUTHORIZED,
          "ADMIN_AUTH_REQUIRED"
        )
      );
      return;
    }

    try {
      req.admin = authService.verifyToken(token);
      next();
    } catch (error) {
      next(error);
    }
  };
}
