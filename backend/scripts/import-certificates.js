import { readFile } from "node:fs/promises";
import path from "node:path";
import { sanitizeDatabaseError } from "../src/config/database.js";
import { runCertificateImport } from "../src/features/certificate/services/certificate-bulk-import.service.js";

function writeLine(stream, message) {
  stream.write(`${message}\n`);
}

function printUsage() {
  writeLine(
    process.stdout,
    [
      "Usage: npm run db:import-certificates -- --file <csv-path> [--apply]",
      "",
      "Without --apply the script runs in dry-run mode and does not write to the database.",
      "With --apply, missing certificate students and all valid certificate records are created.",
      "",
      "Supported CSV columns (header row required):",
      "  fullName, fatherName, courseName, courseStartDate (required)",
      "  skills, durationMonths, courseEndDate, issueDate, grade (optional)",
      "",
      "Rules:",
      "  - fatherName is mandatory and is used with fullName to match or create the student.",
      "  - courseName must match an existing course by name, display name, or code.",
      "  - skills use | or ; separators; blank uses the matched course skills.",
      "  - durationMonths blank uses the matched course duration.",
      "  - courseEndDate blank is calculated from courseStartDate plus durationMonths.",
      "  - issueDate blank defaults to courseEndDate.",
      "  - grade blank defaults to S.",
      "  - registrationNo, certificateNo, and verifyToken are generated automatically.",
      "  - Dates must use YYYY-MM-DD format.",
    ].join("\n")
  );
}

function printInvalidRows(invalidRows) {
  if (invalidRows.length === 0) {
    return;
  }

  writeLine(process.stdout, "");
  writeLine(process.stdout, `Invalid rows skipped (${invalidRows.length}):`);
  for (const row of invalidRows.slice(0, 20)) {
    const label = [row.fullName || "(missing name)", row.courseName || "(missing course)"].join(
      " / "
    );
    writeLine(process.stdout, `  Line ${row.rowNumber} ${label}: ${row.reasons.join("; ")}`);
  }
  if (invalidRows.length > 20) {
    writeLine(process.stdout, `  ...and ${invalidRows.length - 20} more invalid rows`);
  }
}

function printSkippedRows(label, rows) {
  if (rows.length === 0) {
    return;
  }

  writeLine(process.stdout, "");
  writeLine(process.stdout, `${label} (${rows.length}):`);
  for (const row of rows.slice(0, 10)) {
    writeLine(
      process.stdout,
      `  Line ${row.rowNumber} ${row.fullName} / ${row.courseName} / ${row.courseStartDate}`
    );
  }
  if (rows.length > 10) {
    writeLine(process.stdout, `  ...and ${rows.length - 10} more rows`);
  }
}

function printPendingStudents(pendingStudents) {
  if (pendingStudents.length === 0) {
    return;
  }

  writeLine(process.stdout, "");
  writeLine(process.stdout, `New students to create (${pendingStudents.length}):`);
  for (const student of pendingStudents.slice(0, 20)) {
    writeLine(process.stdout, `  ${student.fullName} (father: ${student.fatherName})`);
  }
  if (pendingStudents.length > 20) {
    writeLine(process.stdout, `  ...and ${pendingStudents.length - 20} more students`);
  }
}

function printFailures(label, failures, rowsShown = 20) {
  if (failures.length === 0) {
    return;
  }

  writeLine(process.stdout, "");
  writeLine(process.stdout, `${label} (${failures.length}):`);
  for (const failure of failures.slice(0, rowsShown)) {
    writeLine(
      process.stdout,
      `  ${failure.fullName} (father: ${failure.fatherName}): ${failure.message}`
    );
  }
  if (failures.length > rowsShown) {
    writeLine(process.stdout, `  ...and ${failures.length - rowsShown} more failures`);
  }
}

function parseArgs(args) {
  let filePath = null;
  let apply = false;
  let helpRequested = false;
  const unknownArgs = [];

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === "--apply") {
      apply = true;
    } else if (arg === "--help" || arg === "-h") {
      helpRequested = true;
    } else if (arg === "--file") {
      filePath = args[index + 1] ?? null;
      index += 1;
    } else if (arg.startsWith("--file=")) {
      filePath = arg.slice("--file=".length);
    } else {
      unknownArgs.push(arg);
    }
  }

  return { filePath, apply, helpRequested, unknownArgs };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.helpRequested) {
    printUsage();
    return;
  }

  if (args.unknownArgs.length > 0) {
    writeLine(process.stderr, `Unknown argument(s): ${args.unknownArgs.join(", ")}`);
    printUsage();
    process.exitCode = 1;
    return;
  }

  if (!args.filePath) {
    writeLine(process.stderr, "CSV file path is required. Use --file <csv-path>.");
    printUsage();
    process.exitCode = 1;
    return;
  }

  const resolvedPath = path.resolve(process.cwd(), args.filePath);
  const csvText = await readFile(resolvedPath, "utf8");

  writeLine(
    process.stdout,
    args.apply
      ? "Bulk certificate import (APPLY MODE - database writes enabled)"
      : "Bulk certificate import (DRY RUN - no database writes)"
  );
  writeLine(process.stdout, `CSV file: ${resolvedPath}`);

  const result = await runCertificateImport({
    csvText,
    apply: args.apply,
  });

  writeLine(process.stdout, "");
  writeLine(process.stdout, `Rows scanned: ${result.totalRows}`);
  writeLine(process.stdout, `Valid certificate rows: ${result.validRows}`);
  writeLine(process.stdout, `Invalid rows skipped: ${result.invalidRows.length}`);
  writeLine(process.stdout, `Duplicate CSV rows skipped: ${result.duplicateRows.length}`);
  writeLine(
    process.stdout,
    `Already imported certificates skipped: ${result.alreadyImportedRows.length}`
  );
  writeLine(process.stdout, `New students required: ${result.pendingStudents.length}`);

  if (args.apply) {
    writeLine(process.stdout, `Students created: ${result.createdStudents.length}`);
    writeLine(process.stdout, `Student creation failures: ${result.studentCreateFailures.length}`);
    writeLine(process.stdout, `Certificates created: ${result.createdCertificates.length}`);
    writeLine(
      process.stdout,
      `Certificate creation failures: ${result.certificateCreateFailures.length}`
    );
    writeLine(
      process.stdout,
      `Atomic transaction: ${result.transactional ? "yes" : "no (rollback mode)"}`
    );
    if (result.rolledBack) {
      writeLine(process.stdout, "All writes were rolled back because at least one row failed.");
    }
  }

  printInvalidRows(result.invalidRows);
  printSkippedRows("Duplicate CSV rows skipped", result.duplicateRows);
  printSkippedRows("Already imported certificates skipped", result.alreadyImportedRows);
  printPendingStudents(result.pendingStudents);
  printFailures("Student creation failures", result.studentCreateFailures);
  printFailures("Certificate creation failures", result.certificateCreateFailures);

  writeLine(process.stdout, "");

  if (!args.apply) {
    writeLine(
      process.stdout,
      "Dry run complete. Review the report, then re-run with --apply to create students and certificates."
    );
    process.exitCode = 0;
  } else if (
    result.studentCreateFailures.length > 0 ||
    result.certificateCreateFailures.length > 0
  ) {
    writeLine(process.stdout, "Import rolled back with failures. Fix errors and re-run.");
    process.exitCode = 1;
  } else {
    writeLine(process.stdout, "Import completed successfully.");
    process.exitCode = 0;
  }
}

try {
  await main();
} catch (error) {
  writeLine(process.stderr, `Certificate import failed: ${sanitizeDatabaseError(error)}`);
  process.exitCode = 1;
}
