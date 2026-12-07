import { getDatabaseHealth } from "../config/database.js";
import { createCertificateRouter } from "../features/certificate/certificate.routes.js";
import { HTTP_STATUS } from "../shared/constants/http-status.js";

export function registerModules(app, options = {}) {
  if (!options.hasFrontendBuild) {
    app.get("/", (_req, res) => {
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Jamia Academy Certificate Verification API is running",
      });
    });
  }

  app.get("/api", (_req, res) => {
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

  app.use("/api/certificates", certificateRouter);
}
