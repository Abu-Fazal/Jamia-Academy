import * as Sentry from "@sentry/react";

let sentryEnabled = false;

function readTracesSampleRate() {
  const raw = import.meta.env.VITE_SENTRY_TRACES_SAMPLE_RATE;
  const numeric = Number(raw);
  return Number.isFinite(numeric) && numeric >= 0 && numeric <= 1 ? numeric : 0;
}

export function initializeSentry() {
  const dsn = String(import.meta.env.VITE_SENTRY_DSN || "").trim();
  if (!dsn || sentryEnabled) {
    return sentryEnabled;
  }

  Sentry.init({
    dsn,
    environment:
      String(import.meta.env.VITE_SENTRY_ENVIRONMENT || "").trim() ||
      import.meta.env.MODE,
    tracesSampleRate: readTracesSampleRate(),
    sendDefaultPii: false,
  });
  sentryEnabled = true;
  return true;
}

export function isSentryEnabled() {
  return sentryEnabled;
}

export function captureClientException(error, context = {}) {
  if (!sentryEnabled) {
    return;
  }

  Sentry.withScope((scope) => {
    if (context.componentStack) {
      scope.setContext("react", { componentStack: context.componentStack });
    }
    Sentry.captureException(error);
  });
}
