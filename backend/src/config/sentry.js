import * as Sentry from "@sentry/node";
import { env } from "./env.js";

let sentryEnabled = false;

export function initializeSentry() {
  if (!env.sentryDsn || sentryEnabled) {
    return sentryEnabled;
  }

  Sentry.init({
    dsn: env.sentryDsn,
    environment: env.sentryEnvironment || env.nodeEnv,
    tracesSampleRate: env.sentryTracesSampleRate,
    sendDefaultPii: false,
  });
  sentryEnabled = true;
  return true;
}

export function isSentryEnabled() {
  return sentryEnabled;
}

export function captureServerException(error, context = {}) {
  if (!sentryEnabled) {
    return;
  }

  Sentry.withScope((scope) => {
    if (context.requestId) {
      scope.setTag("request_id", context.requestId);
    }
    if (context.route) {
      scope.setTag("route", context.route);
    }
    if (context.method) {
      scope.setTag("method", context.method);
    }
    if (context.statusCode) {
      scope.setTag("status_code", String(context.statusCode));
    }
    Sentry.captureException(error);
  });
}
