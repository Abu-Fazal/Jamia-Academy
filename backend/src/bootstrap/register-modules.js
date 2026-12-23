import {
  connectToDatabase,
  getDatabaseHealth,
  measureDatabaseLatencyMs,
} from "../config/database.js";
import { createAdminCorsMiddleware, createCorsMiddleware } from "../config/cors.js";
import { createAdminRouter } from "../features/certificate/admin.routes.js";
import { createCertificateRouter } from "../features/certificate/certificate.routes.js";
import { HTTP_STATUS } from "../shared/constants/http-status.js";
import { noStoreMiddleware } from "../shared/middleware/no-store.middleware.js";

export function registerModules(app, options = {}) {
  app.use("/api", noStoreMiddleware);

  app.get("/", (_req, res) => {
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: "Jamia Academy Certificate Verification API is running",
    });
  });

  app.get("/api/health", async (_req, res) => {
    const database = getDatabaseHealth();
    const databaseLatencyMs = await measureDatabaseLatencyMs();
    res.status(HTTP_STATUS.OK).json({
      success: true,
      status: database.connected ? "ok" : "degraded",
      database: { ...database, latencyMs: databaseLatencyMs },
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  app.get("/api/health/live", (req, res) => {
    res.status(HTTP_STATUS.OK).json({
      success: true,
      status: "ok",
      uptimeSeconds: Math.round(process.uptime()),
      requestId: req.requestId,
    });
  });

  app.get("/api/health/ready", async (req, res) => {
    let database = getDatabaseHealth();
    if (!database.connected) {
      try {
        await (options.connectDatabase || connectToDatabase)();
        database = getDatabaseHealth();
      } catch {
        database = getDatabaseHealth();
      }
    }
    const databaseLatencyMs = await measureDatabaseLatencyMs();
    const ready = database.connected && databaseLatencyMs !== null;
    res.status(ready ? HTTP_STATUS.OK : HTTP_STATUS.SERVICE_UNAVAILABLE).json({
      success: ready,
      status: ready ? "ready" : "not_ready",
      database: { ...database, latencyMs: databaseLatencyMs },
      uptimeSeconds: Math.round(process.uptime()),
      requestId: req.requestId,
    });
  });

  app.get("/api/v1/admin", (_req, res) => {
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: "Jamia Academy Admin API is running",
      uptimeSeconds: Math.round(process.uptime()),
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
