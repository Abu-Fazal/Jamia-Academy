import { Router } from "express";
import { HTTP_STATUS } from "../../shared/constants/http-status.js";
import { AppError } from "../../shared/errors/app-error.js";
import { createAdminAuthMiddleware } from "../../shared/middleware/auth.middleware.js";
import { noStoreMiddleware } from "../../shared/middleware/no-store.middleware.js";
import { createAdminLoginRateLimiter } from "../../shared/middleware/rate-limit.middleware.js";
import { asyncHandler } from "../../shared/utils/async-handler.js";
import { createAdminAuthController } from "./admin-auth.controller.js";
import { createAdminCertificateController } from "./certificate-admin.controller.js";
import { createCourseController } from "./course.controller.js";
import { createAuditLogService } from "./services/audit-log.service.js";
import { createSettingsController } from "./settings.controller.js";
import { createStudentController } from "./student.controller.js";

function methodNotAllowed(allowedMethods) {
  return (_req, _res, next) => {
    next(
      new AppError(
        `Method not allowed. Allowed methods: ${allowedMethods.join(", ")}`,
        HTTP_STATUS.METHOD_NOT_ALLOWED,
        "METHOD_NOT_ALLOWED"
      )
    );
  };
}

export function createAdminRouter({
  authMiddleware = createAdminAuthMiddleware(),
  loginRateLimiter = createAdminLoginRateLimiter(),
  authController = createAdminAuthController(),
  courseController = createCourseController(),
  studentController = createStudentController(),
  settingsController = createSettingsController(),
  certificateController = createAdminCertificateController(),
  auditLogService = createAuditLogService(),
} = {}) {
  const router = Router();

  router
    .route("/auth/config")
    .get(asyncHandler(authController.getConfig.bind(authController)))
    .all(methodNotAllowed(["GET"]));

  router
    .route("/auth/login")
    .post(loginRateLimiter, asyncHandler(authController.login.bind(authController)))
    .all(methodNotAllowed(["POST"]));

  router.use(noStoreMiddleware);
  router.use(authMiddleware);

  router
    .route("/audit-logs")
    .get(
      asyncHandler(async (req, res) => {
        const { logs, pagination } = await auditLogService.list({
          page: req.query?.page,
          limit: req.query?.limit,
          search: req.query?.search,
          action: req.query?.action,
          entityType: req.query?.entityType,
          entityId: req.query?.entityId,
        });

        res.set("Cache-Control", "no-store");
        res.status(HTTP_STATUS.OK).json({
          success: true,
          message: "Audit logs fetched successfully",
          data: { logs, pagination },
        });
      })
    )
    .all(methodNotAllowed(["GET"]));

  router
    .route("/courses")
    .get(asyncHandler(courseController.listCourses.bind(courseController)))
    .post(asyncHandler(courseController.createCourse.bind(courseController)))
    .all(methodNotAllowed(["GET", "POST"]));

  router
    .route("/courses/:id")
    .get(asyncHandler(courseController.getCourse.bind(courseController)))
    .patch(asyncHandler(courseController.updateCourse.bind(courseController)))
    .delete(asyncHandler(courseController.deleteCourse.bind(courseController)))
    .all(methodNotAllowed(["GET", "PATCH", "DELETE"]));

  router
    .route("/students")
    .get(asyncHandler(studentController.listStudents.bind(studentController)))
    .post(asyncHandler(studentController.createStudent.bind(studentController)))
    .all(methodNotAllowed(["GET", "POST"]));

  router
    .route("/students/:id")
    .get(asyncHandler(studentController.getStudent.bind(studentController)))
    .patch(asyncHandler(studentController.updateStudent.bind(studentController)))
    .delete(asyncHandler(studentController.deleteStudent.bind(studentController)))
    .all(methodNotAllowed(["GET", "PATCH", "DELETE"]));

  router
    .route("/settings")
    .get(asyncHandler(settingsController.getSettings.bind(settingsController)))
    .put(asyncHandler(settingsController.updateSettings.bind(settingsController)))
    .all(methodNotAllowed(["GET", "PUT"]));

  router
    .route("/certificates")
    .get(asyncHandler(certificateController.listCertificates.bind(certificateController)))
    .post(asyncHandler(certificateController.issueCertificate.bind(certificateController)))
    .all(methodNotAllowed(["GET", "POST"]));

  router
    .route("/certificates/:id/revoke")
    .post(asyncHandler(certificateController.revokeCertificate.bind(certificateController)))
    .all(methodNotAllowed(["POST"]));

  router
    .route("/certificates/:id")
    .get(asyncHandler(certificateController.getCertificate.bind(certificateController)))
    .all(methodNotAllowed(["GET"]));

  return router;
}
