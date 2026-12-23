import mongoose from "mongoose";
import {
  connectToDatabase,
  disconnectFromDatabase,
  sanitizeDatabaseError,
} from "../src/config/database.js";
import { restoreDatabaseBackup } from "../src/features/certificate/services/database-backup.service.js";

function writeLine(stream, message) {
  stream.write(`${message}\n`);
}

function parseArgs(argv) {
  const args = { apply: false, overwrite: false, input: "" };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === "--apply") {
      args.apply = true;
    } else if (value === "--overwrite") {
      args.overwrite = true;
    } else if (value === "--input") {
      args.input = argv[index + 1] || "";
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
      "Usage: npm run db:restore -- --input <backup-dir> [--apply] [--overwrite]",
      "",
      "Default mode verifies the manifest, checksums, and every archived document without writes.",
      "Pass --apply to insert missing documents. Existing documents are kept unless --overwrite is supplied.",
      "Restore never drops collections or deletes documents.",
    ].join("\n")
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }
  if (!args.input) {
    throw new Error("--input <backup-dir> is required");
  }

  await connectToDatabase();
  try {
    const result = await restoreDatabaseBackup({
      db: mongoose.connection.db,
      inputDir: args.input,
      apply: args.apply,
      overwrite: args.overwrite,
    });

    writeLine(
      process.stdout,
      result.applied
        ? `Restore applied from ${result.inputDir}`
        : `Restore dry run from ${result.inputDir} (no database writes)`
    );
    for (const collection of result.collections) {
      const detail = result.applied
        ? `inserted=${collection.inserted} updated=${collection.updated} skipped=${collection.skipped}`
        : "verified";
      writeLine(
        process.stdout,
        `  ${collection.name}: ${collection.scanned} document(s) (${detail})`
      );
    }
    writeLine(
      process.stdout,
      `Total scanned: ${result.totalScanned}, inserted: ${result.totalInserted}, updated: ${result.totalUpdated}, skipped: ${result.totalSkipped}`
    );
    if (!result.applied) {
      writeLine(process.stdout, "Re-run with --apply to restore missing documents.");
    }
  } finally {
    await disconnectFromDatabase();
  }
}

try {
  await main();
} catch (error) {
  writeLine(process.stderr, `Restore failed: ${sanitizeDatabaseError(error)}`);
  process.exitCode = 1;
}
