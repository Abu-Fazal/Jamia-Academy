import {
  connectToDatabase,
  disconnectFromDatabase,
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
  } catch {
    writeTerminalLine(
      process.stdout,
      "Database offline: starting server without live MongoDB connection"
    );
    logger.info("Database offline: starting server without live MongoDB connection");
  }

  const server = app.listen(env.port, "0.0.0.0", () => {
    writeTerminalLine(
      process.stdout,
      `Server running on port ${env.port} successfully (http://0.0.0.0:${env.port})`
    );
    logger.info({ port: env.port, host: "0.0.0.0", env: env.nodeEnv }, "Server running successfully");
  });

  server.on("error", (err) => {
    const reason = err?.message || "Unknown server error";
    writeTerminalLine(process.stderr, `Server failed to start on port ${env.port}: ${reason}`);
    logger.error({ port: env.port, errName: err?.name, errMessage: reason }, "Server error");
  });

  const shutdown = async (signal) => {
    logger.info({ signal }, "Shutting down server");
    server.close(async () => {
      await disconnectFromDatabase();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  return server;
}
