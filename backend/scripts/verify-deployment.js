import "dotenv/config";
import { verifyDeployment } from "../src/features/certificate/services/deployment-verification.service.js";

function writeLine(stream, message) {
  stream.write(`${message}\n`);
}

function defaultOrigin() {
  const configured = process.env.VERIFY_ORIGIN || process.env.FRONTEND_ORIGIN || "";
  const first = configured
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean)[0];
  return first || "https://jamiaacademy.in";
}

function parseArgs(argv) {
  const args = { url: process.env.VERIFY_BASE_URL || "", origin: defaultOrigin() };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === "--url") {
      args.url = argv[index + 1] || "";
      index += 1;
    } else if (value === "--origin") {
      args.origin = argv[index + 1] || "";
      index += 1;
    } else if (value === "--help" || value === "-h") {
      args.help = true;
    } else {
      throw new Error(`Unknown argument: ${value}`);
    }
  }
  return args;
}

function printHelp() {
  writeLine(
    process.stdout,
    [
      "Usage: npm run verify:deployment -- --url <api-base-url> [--origin <allowed-frontend-origin>]",
      "",
      "Checks liveness, database readiness, public courses, admin status, and security headers.",
      "You can also set VERIFY_BASE_URL and VERIFY_ORIGIN instead of passing flags.",
      "Origin defaults to the first FRONTEND_ORIGIN entry, or https://jamiaacademy.in.",
    ].join("\n")
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }
  if (!args.url) {
    throw new Error("--url <api-base-url> or VERIFY_BASE_URL is required");
  }

  const result = await verifyDeployment({ baseUrl: args.url, origin: args.origin });
  writeLine(
    process.stdout,
    `Deployment verification for ${result.baseUrl} (origin: ${result.origin || "none"}, ${result.verifiedAt})`
  );
  for (const check of result.checks) {
    writeLine(
      process.stdout,
      `  [${check.ok ? "OK" : "FAIL"}] ${check.name}: ${check.detail}${check.status ? ` (HTTP ${check.status})` : ""}`
    );
  }
  writeLine(process.stdout, "");
  writeLine(
    process.stdout,
    result.ok ? "Deployment verification passed." : "Deployment verification failed."
  );
  process.exitCode = result.ok ? 0 : 1;
}

try {
  await main();
} catch (error) {
  writeLine(process.stderr, `Deployment verification failed: ${error?.message || "unknown error"}`);
  process.exitCode = 1;
}
