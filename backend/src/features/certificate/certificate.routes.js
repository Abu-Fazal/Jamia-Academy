import { Router } from "express";
import { HTTP_STATUS } from "../../shared/constants/http-status.js";
import { AppError } from "../../shared/errors/app-error.js";
import { noStoreMiddleware } from "../../shared/middleware/no-store.middleware.js";
import { createVerificationRateLimiter } from "../../shared/middleware/rate-limit.middleware.js";
import { asyncHandler } from "../../shared/utils/async-handler.js";
import { createCertificateController } from "./certificate.controller.js";

function methodNotAllowed(message) {
  return (_req, _res, next) => {
    next(new AppError(message, HTTP_STATUS.METHOD_NOT_ALLOWED, "METHOD_NOT_ALLOWED"));
  };
}

export function createCertificateRouter({
  controller = createCertificateController(),
  rateLimiter = createVerificationRateLimiter(),
} = {}) {
  const router = Router();

  router.use(noStoreMiddleware);

  router
    .route("/courses")
    .get(asyncHandler(controller.listPublicCourses.bind(controller)))
    .all(
      methodNotAllowed("Method not allowed. Use GET /api/v1/certificates/courses")
    );

  router
    .route("/verify")
    .post(rateLimiter, asyncHandler(controller.verifyCertificate.bind(controller)))
    .all(
      methodNotAllowed("Method not allowed. Use POST /api/v1/certificates/verify")
    );

  router
    .route("/token/:token")
    .get(rateLimiter, asyncHandler(controller.lookupCertificateByToken.bind(controller)))
    .all(
      methodNotAllowed("Method not allowed. Use GET /api/v1/certificates/token/:token")
    );

  router
    .route("/number/:certificateNo")
    .get(rateLimiter, asyncHandler(controller.lookupCertificateByNumber.bind(controller)))
    .all(
      methodNotAllowed("Method not allowed. Use GET /api/v1/certificates/number/:certificateNo")
    );

  return router;
}
