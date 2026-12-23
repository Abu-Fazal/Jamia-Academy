import { join } from "node:path";
import mongoose from "mongoose";
import {
  connectToDatabase,
  disconnectFromDatabase,
  sanitizeDatabaseError,
} from "../src/config/database.js";
import { createDatabaseBackup } from "../src/features/certificate/services/database-backup.service.js";

function writeLine(stream, message) {
  stream.write(`${message}\n`);
}

function parseArgs(argv) {
  const args = { apply: false, output: "" };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === "--apply") {
      args.apply = true;
    } else if (value === "--output") {
      args.output = argv[index + 1] || "";
      index += 1;
    } else if (value === "--help" || value === "-h") {
      args.help = true;
    } else {
      throw new Error(`Unknown argument: ${value}`);
    }
  }
  return args;
}

function defaultOutputDir() {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return join("backups", stamp);
}

function printHelp() {
  writeLine(
    process.stdout,
    [
      "Usage: npm run db:backup -- [--output <dir>] [--apply]",
      "",
      "Default mode is a read-only dry run that lists collections and document counts.",
      "Pass --apply to write a compressed JSONL.gz backup plus manifest.json.",
    ].join("\n")
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const outputDir = args.output || defaultOutputDir();
  await connectToDatabase();
  try {
    const result = await createDatabaseBackup({
      db: mongoose.connection.db,
      outputDir,
      apply: args.apply,
    });

    writeLine(
      process.stdout,
      result.applied
        ? `Backup written to ${result.outputDir}`
        : `Backup dry run for ${result.outputDir} (no files written)`
    );
    for (const collection of result.collections) {
      writeLine(
        process.stdout,
        `  ${collection.name}: ${collection.count} document(s) -> ${collection.file}`
      );
    }
    writeLine(process.stdout, `Total documents: ${result.totalDocuments}`);
    if (!result.applied) {
      writeLine(process.stdout, "Re-run with --apply to create the backup files.");
    }
  } finally {
    await disconnectFromDatabase();
  }
}

try {
  await main();
} catch (error) {
  writeLine(process.stderr, `Backup failed: ${sanitizeDatabaseError(error)}`);
  process.exitCode = 1;
}
