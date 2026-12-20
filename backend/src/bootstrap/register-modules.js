import { getDatabaseHealth } from "../config/database.js";
import { createAdminCorsMiddleware, createCorsMiddleware } from "../config/cors.js";
import { createAdminRouter } from "../features/certificate/admin.routes.js";
import { createCertificateRouter } from "../features/certificate/certificate.routes.js";
import { HTTP_STATUS } from "../shared/constants/http-status.js";

export function registerModules(app, options = {}) {
  app.get("/", (_req, res) => {
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: "Jamia Academy Certificate Verification API is running",
    });
  });

  app.get("/api/health", (_req, res) => {
    res.status(HTTP_STATUS.OK).json({
      success: true,
      status: "ok",
      database: getDatabaseHealth(),
    });
  });

  app.get("/api/v1/admin", (_req, res) => {
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: "Jamia Academy Admin API is running",
    });
  });

  const certificateRouter =
    options.certificateRouter ||
    createCertificateRouter({
      controller: options.certificateController,
      rateLimiter: options.rateLimiter,
    });

  const adminRouter =
    options.adminRouter ||
    createAdminRouter({
      loginRateLimiter: options.adminLoginRateLimiter,
    });

  // CORS is enforced only on the certificate APIs. Status and health routes
  // stay directly reachable for browser checks and uptime monitors.
  app.use("/api/v1/certificates", createCorsMiddleware(), certificateRouter);
  app.use("/api/v1/admin", createAdminCorsMiddleware(), adminRouter);
}
