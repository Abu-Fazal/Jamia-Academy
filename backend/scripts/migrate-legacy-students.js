import { sanitizeDatabaseError } from "../src/config/database.js";
import { runLegacyStudentMigration } from "../src/features/certificate/services/legacy-migration.service.js";

function writeLine(stream, message) {
  stream.write(`${message}\n`);
}

function printUsage() {
  writeLine(
    process.stdout,
    [
      "Usage: npm run db:migrate-legacy-students -- [--apply]",
      "",
      "Without --apply the script runs in dry-run mode and does not write to the database.",
      "With --apply, missing CertificateStudent records are created from legacy students.",
      "Legacy students collection is never modified.",
    ].join("\n")
  );
}

function printInvalidRecords(invalidRecords) {
  if (invalidRecords.length === 0) {
    return;
  }

  writeLine(process.stdout, "");
  writeLine(process.stdout, `Invalid legacy records skipped (${invalidRecords.length}):`);
  const sample = invalidRecords.slice(0, 20);

  for (const record of sample) {
    writeLine(
      process.stdout,
      `  ${record.legacyId || "(missing id)"}: ${record.reasons.join("; ")}`
    );
  }

  if (invalidRecords.length > sample.length) {
    writeLine(
      process.stdout,
      `  ...and ${invalidRecords.length - sample.length} more invalid records`
    );
  }
}

function printCreateFailures(createFailures) {
  if (createFailures.length === 0) {
    return;
  }

  writeLine(process.stdout, "");
  writeLine(process.stdout, `Failed to create students (${createFailures.length}):`);

  for (const failure of createFailures.slice(0, 20)) {
    writeLine(process.stdout, `  ${failure.legacyId || "(missing id)"}: ${failure.message}`);
  }

  if (createFailures.length > 20) {
    writeLine(process.stdout, `  ...and ${createFailures.length - 20} more failures`);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const helpRequested = args.includes("--help") || args.includes("-h");
  const apply = args.includes("--apply");
  const unknownArgs = args.filter((arg) => arg !== "--apply" && arg !== "--help" && arg !== "-h");

  if (helpRequested) {
    printUsage();
    return;
  }

  if (unknownArgs.length > 0) {
    writeLine(process.stderr, `Unknown argument(s): ${unknownArgs.join(", ")}`);
    printUsage();
    process.exitCode = 1;
    return;
  }

  writeLine(
    process.stdout,
    apply
      ? "Legacy student migration (APPLY MODE - missing students will be created)"
      : "Legacy student migration (DRY RUN - no database writes)"
  );

  const result = await runLegacyStudentMigration({ apply });

  writeLine(process.stdout, "");
  writeLine(process.stdout, `Scanned legacy students: ${result.scanned}`);
  writeLine(process.stdout, `Valid legacy records: ${result.validRecords}`);
  writeLine(process.stdout, `Invalid legacy records: ${result.invalidRecords.length}`);
  writeLine(process.stdout, `Duplicate legacy records skipped: ${result.duplicateLegacyRecords}`);
  writeLine(process.stdout, `Existing certificate students: ${result.existingStudents}`);
  writeLine(process.stdout, `Already migrated (identity match): ${result.alreadyMigratedRecords}`);
  writeLine(process.stdout, `Pending new students: ${result.pendingNewStudents}`);

  if (apply) {
    writeLine(process.stdout, `Created students: ${result.createdCount}`);
    writeLine(process.stdout, `Failed creations: ${result.createFailures.length}`);
  }

  writeLine(process.stdout, "");
  writeLine(process.stdout, `Distinct legacy courses (${result.distinctCourses.length}):`);

  if (result.distinctCourses.length === 0) {
    writeLine(process.stdout, "  (none)");
  } else {
    for (const course of result.distinctCourses) {
      writeLine(process.stdout, `  - ${course.name} (${course.legacyRecordCount} legacy records)`);
    }
  }

  printInvalidRecords(result.invalidRecords);
  printCreateFailures(result.createFailures);

  writeLine(process.stdout, "");

  if (!apply) {
    writeLine(process.stdout, "Dry run complete. Re-run with --apply to create pending students.");
    process.exitCode = 0;
  } else if (result.createFailures.length > 0) {
    writeLine(process.stdout, "Migration completed with failures. Fix errors and re-run.");
    process.exitCode = 1;
  } else {
    writeLine(process.stdout, "Migration completed successfully.");
    process.exitCode = 0;
  }
}

try {
  await main();
} catch (error) {
  writeLine(process.stderr, `Migration failed: ${sanitizeDatabaseError(error)}`);
  process.exitCode = 1;
}
