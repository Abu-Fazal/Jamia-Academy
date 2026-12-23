import express from "express";
import helmet from "helmet";
import { errorMiddleware } from "../shared/middleware/error.middleware.js";
import { noStoreMiddleware } from "../shared/middleware/no-store.middleware.js";
import { notFoundMiddleware } from "../shared/middleware/not-found.middleware.js";
import { requestIdMiddleware } from "../shared/middleware/request-id.middleware.js";
import { createHttpLogger } from "../shared/utils/logger.js";
import { registerModules } from "./register-modules.js";

export function createApp(options = {}) {
  const app = express();

  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(requestIdMiddleware);

  app.use(helmet());
  app.use(
    helmet.contentSecurityPolicy({
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "https:"],
        scriptSrc: ["'self'"],
        connectSrc: ["'self'", "https://api.emailjs.com"],
      },
    })
  );
  app.use(createHttpLogger());
  app.use(noStoreMiddleware);
  app.use(express.json({ limit: "10kb" }));

  registerModules(app, options);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
