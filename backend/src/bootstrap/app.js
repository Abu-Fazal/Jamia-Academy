import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import helmet from "helmet";
import { createCorsMiddleware } from "../config/cors.js";
import { env } from "../config/env.js";
import { errorMiddleware } from "../shared/middleware/error.middleware.js";
import { notFoundMiddleware } from "../shared/middleware/not-found.middleware.js";
import { createHttpLogger } from "../shared/utils/logger.js";
import { registerModules } from "./register-modules.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIST_DIR = path.resolve(__dirname, "../../../frontend/dist");
const FRONTEND_INDEX_HTML = path.join(FRONTEND_DIST_DIR, "index.html");

export function createApp(options = {}) {
  const app = express();
  const hasFrontendBuild = !env.isTest && fs.existsSync(FRONTEND_INDEX_HTML);

  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(createCorsMiddleware());
  app.use(createHttpLogger());
  app.use(express.json({ limit: "10kb" }));

  registerModules(app, { ...options, hasFrontendBuild });

  if (hasFrontendBuild) {
    app.use(express.static(FRONTEND_DIST_DIR));
    app.get(/^\/(?!api(?:\/|$)).*/, (_req, res) => {
      res.sendFile(FRONTEND_INDEX_HTML);
    });
  }

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
