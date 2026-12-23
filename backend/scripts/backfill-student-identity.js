import { sanitizeDatabaseError } from "../src/config/database.js";
import { backfillCertificateStudentIdentityKeys } from "../src/features/certificate/services/database-maintenance.service.js";

function writeLine(stream, message) {
  stream.write(`${message}\n`);
}

async function main() {
  const apply = process.argv.includes("--apply");

  writeLine(
    process.stdout,
    apply
      ? "Certificate student identity backfill (APPLY MODE)"
      : "Certificate student identity backfill (DRY RUN - no database writes)"
  );

  const result = await backfillCertificateStudentIdentityKeys({ apply });

  writeLine(process.stdout, `Scanned missing identity records: ${result.scanned}`);
  writeLine(process.stdout, `Pending updates: ${result.pending}`);
  writeLine(process.stdout, `Invalid records skipped: ${result.invalidStudents.length}`);

  if (apply) {
    writeLine(process.stdout, `Updated records: ${result.updatedCount}`);
  }

  writeLine(process.stdout, "");
  writeLine(
    process.stdout,
    apply
      ? "Identity backfill completed."
      : "Dry run complete. Re-run with --apply to update records."
  );
  process.exitCode = result.invalidStudents.length > 0 && apply ? 1 : 0;
}

try {
  await main();
} catch (error) {
  writeLine(process.stderr, `Identity backfill failed: ${sanitizeDatabaseError(error)}`);
  process.exitCode = 1;
}
