import { sanitizeDatabaseError } from "../src/config/database.js";
import { runDataIntegrityAudit } from "../src/features/certificate/services/data-integrity.service.js";

function writeLine(stream, message) {
  stream.write(`${message}\n`);
}

async function main() {
  const result = await runDataIntegrityAudit();

  writeLine(process.stdout, "Jamia Academy certificate data integrity audit (read-only)");
  writeLine(process.stdout, `Generated at: ${result.generatedAt}`);
  writeLine(process.stdout, "");
  writeLine(process.stdout, "Counts:");
  for (const [key, value] of Object.entries(result.counts)) {
    writeLine(process.stdout, `  ${key}: ${value}`);
  }
  writeLine(process.stdout, "");
  writeLine(process.stdout, "Checks:");
  for (const check of result.checks) {
    writeLine(process.stdout, `  [${check.status.toUpperCase()}] ${check.name}: ${check.count}`);
  }
  writeLine(process.stdout, "");
  writeLine(
    process.stdout,
    result.ok ? "Data integrity audit passed." : "Data integrity audit failed."
  );
  process.exitCode = result.ok ? 0 : 1;
}

try {
  await main();
} catch (error) {
  writeLine(process.stderr, `Data integrity audit failed to run: ${sanitizeDatabaseError(error)}`);
  process.exitCode = 1;
}
