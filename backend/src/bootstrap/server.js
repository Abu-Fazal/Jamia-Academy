import {
  connectToDatabase,
  disconnectFromDatabase,
  sanitizeDatabaseError,
} from "../config/database.js";
import { env } from "../config/env.js";
import { logger } from "../shared/utils/logger.js";

function writeTerminalLine(stream, message) {
  if (!env.isTest) {
    stream.write(`${message}\n`);
  }
}

export async function startServer(app) {
  try {
    await connectToDatabase();
    writeTerminalLine(process.stdout, "Database connected successfully (database: jamia_academy)");
    logger.info({ database: "jamia_academy" }, "Database connected successfully");
  } catch (err) {
    const safeReason = sanitizeDatabaseError(err);
    writeTerminalLine(process.stderr, `Database connection failed: ${safeReason}`);
    logger.error({ errName: err?.name, errMessage: safeReason }, "Database connection failed");
    throw err;
  }

  const server = app.listen(env.port, () => {
    writeTerminalLine(
      process.stdout,
      `Server running on port ${env.port} successfully (http://localhost:${env.port})`
    );
    logger.info({ port: env.port, env: env.nodeEnv }, "Server running successfully");
  });

  server.on("error", (err) => {
    const reason = err?.message || "Unknown server error";
    writeTerminalLine(process.stderr, `Server failed to start on port ${env.port}: ${reason}`);
    logger.error({ port: env.port, errName: err?.name, errMessage: reason }, "Server error");
  });

  const shutdown = async (signal) => {
    logger.info({ signal }, "Shutting down server");
    const forceExitTimer = setTimeout(() => {
      logger.error({ signal }, "Graceful shutdown timed out, forcing exit");
      process.exit(1);
    }, 10_000);
    forceExitTimer.unref?.();
    server.close(async () => {
      clearTimeout(forceExitTimer);
      try {
        await disconnectFromDatabase();
      } finally {
        process.exit(0);
      }
    });
    server.closeIdleConnections?.();
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));

  return server;
}
