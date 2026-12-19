import { Router } from "express";
import { HTTP_STATUS } from "../../shared/constants/http-status.js";
import { AppError } from "../../shared/errors/app-error.js";
import { createVerificationRateLimiter } from "../../shared/middleware/rate-limit.middleware.js";
import { asyncHandler } from "../../shared/utils/async-handler.js";
import { createCertificateController } from "./certificate.controller.js";

export function createCertificateRouter({
  controller = createCertificateController(),
  rateLimiter = createVerificationRateLimiter(),
} = {}) {
  const router = Router();

  router
    .route("/verify")
    .post(rateLimiter, asyncHandler(controller.verifyCertificate.bind(controller)))
    .all((_req, _res, next) => {
      next(
        new AppError(
          "Method not allowed. Use POST /api/v1/certificates/verify",
          HTTP_STATUS.METHOD_NOT_ALLOWED,
          "METHOD_NOT_ALLOWED"
        )
      );
    });

  router
    .route("/token/:token")
    .get(rateLimiter, asyncHandler(controller.lookupCertificateByToken.bind(controller)))
    .all((_req, _res, next) => {
      next(
        new AppError(
          "Method not allowed. Use GET /api/v1/certificates/token/:token",
          HTTP_STATUS.METHOD_NOT_ALLOWED,
          "METHOD_NOT_ALLOWED"
        )
      );
    });

  return router;
}
