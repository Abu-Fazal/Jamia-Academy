import { sanitizeDatabaseError } from "../src/config/database.js";
import { syncCertificateIndexes } from "../src/features/certificate/services/database-maintenance.service.js";

function writeLine(stream, message) {
  stream.write(`${message}\n`);
}

async function main() {
  writeLine(
    process.stdout,
    "Creating missing certificate model indexes (non-destructive: existing indexes are never dropped)..."
  );

  const results = await syncCertificateIndexes();

  for (const result of results) {
    const indexesText =
      result.indexes.length > 0 ? result.indexes.join(", ") : "(no custom indexes)";
    writeLine(process.stdout, `${result.model} -> ${result.collection}: ${indexesText}`);
  }

  writeLine(process.stdout, "Certificate model indexes are ready.");
  process.exitCode = 0;
}

try {
  await main();
} catch (error) {
  writeLine(process.stderr, `Index sync failed: ${sanitizeDatabaseError(error)}`);
  process.exitCode = 1;
}
