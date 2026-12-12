import { getDatabaseHealth } from "../config/database.js";
import { createCorsMiddleware } from "../config/cors.js";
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

  const certificateRouter =
    options.certificateRouter ||
    createCertificateRouter({
      controller: options.certificateController,
      rateLimiter: options.rateLimiter,
    });

  // CORS is enforced only on the public verification API. Status and health
  // routes stay directly reachable for browser checks and uptime monitors.
  app.use("/api/v1/certificates", createCorsMiddleware(), certificateRouter);
}
