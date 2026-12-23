import { sanitizeDatabaseError } from "./config/database.js";
import { env } from "./config/env.js";
import { initializeSentry } from "./config/sentry.js";
import { logger } from "./shared/utils/logger.js";
import { createApp } from "./bootstrap/app.js";
import { startServer } from "./bootstrap/server.js";

initializeSentry();
const app = createApp();

const isVercel = Boolean(process.env.VERCEL);

if (!isVercel && !env.isTest) {
  startServer(app).catch((err) => {
    logger.error(
      { errName: err?.name, errMessage: sanitizeDatabaseError(err) },
      "Failed to start server"
    );
    process.exit(1);
  });
}

export default app;
