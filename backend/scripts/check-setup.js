import { sanitizeDatabaseError } from "../src/config/database.js";
import { runSetupCheck } from "../src/features/certificate/services/database-maintenance.service.js";

function writeLine(stream, message) {
  stream.write(`${message}\n`);
}

function formatStatus(status) {
  return status.toUpperCase();
}

function describeCheck(check) {
  const { name, status, details } = check;

  if (name === "adminAuth") {
    return [
      `[${formatStatus(status)}] Admin auth configuration`,
      `  username configured: ${details.usernameConfigured ? "yes" : "no"}`,
      `  password hash configured: ${details.passwordHashConfigured ? "yes" : "no"}`,
      `  password hash valid: ${details.passwordHashValid ? "yes" : "no"}`,
      `  JWT secret configured: ${details.jwtSecretConfigured ? "yes" : "no"}`,
      `  JWT secret valid: ${details.jwtSecretValid ? "yes" : "no"}`,
    ];
  }

  if (name === "database") {
    return [
      `[${formatStatus(status)}] Database connection`,
      details.message ? `  error: ${details.message}` : `  database: ${details.database}`,
    ];
  }

  if (name === "indexes") {
    const lines = [`[${formatStatus(status)}] Certificate model indexes`];

    for (const model of details.models) {
      const missingText =
        model.missingIndexes.length > 0 ? ` missing: ${model.missingIndexes.join(", ")}` : "";
      const errorText = model.error ? ` error: ${model.error}` : "";
      lines.push(
        `  ${model.model} (${model.collection}): ${formatStatus(model.status)}${missingText}${errorText}`
      );
    }

    return lines;
  }

  if (name === "instituteSettings") {
    const errorText = details.error ? ` (${details.error})` : "";
    return [
      `[${formatStatus(status)}] Institute settings document`,
      `  key "${details.key}" present: ${details.present ? "yes" : "no"}${errorText}`,
    ];
  }

  if (name === "legacyStudents") {
    const errorText = details.error ? ` (${details.error})` : "";
    return [
      `[${formatStatus(status)}] Legacy students collection`,
      `  ${details.collection} present: ${details.present ? "yes" : "no"}${errorText}`,
    ];
  }

  return [`[${formatStatus(status)}] ${name}`];
}

async function main() {
  const result = await runSetupCheck();

  writeLine(process.stdout, `Jamia Academy backend setup check (${result.environment})`);
  writeLine(process.stdout, "");

  for (const check of result.checks) {
    for (const line of describeCheck(check)) {
      writeLine(process.stdout, line);
    }
  }

  writeLine(process.stdout, "");
  writeLine(process.stdout, result.ok ? "Setup check passed." : "Setup check failed.");
  process.exitCode = result.ok ? 0 : 1;
}

try {
  await main();
} catch (error) {
  writeLine(process.stderr, `Setup check failed: ${sanitizeDatabaseError(error)}`);
  process.exitCode = 1;
}
