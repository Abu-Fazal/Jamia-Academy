import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";
import mongoose from "mongoose";

const { EJSON } = mongoose.mongo.BSON;

export const BACKUP_FORMAT_VERSION = 1;
export const BACKUP_MANIFEST_FILENAME = "manifest.json";
export const RESTORE_BATCH_SIZE = 500;

const ARCHIVE_FILE_PATTERN = /^\d{4}\.jsonl\.gz$/;
const COLLECTION_NAME_PATTERN = /^[A-Za-z0-9_.-]{1,120}$/;

export function serializeBackupDocument(document) {
  return `${EJSON.stringify(document, undefined, undefined, { relaxed: false })}\n`;
}

export function parseBackupDocument(line) {
  const parsed = EJSON.parse(line, { relaxed: false });
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || !parsed._id) {
    throw new Error("Backup document is missing an _id value");
  }
  return parsed;
}

export function archiveFilename(index) {
  return `${String(index).padStart(4, "0")}.jsonl.gz`;
}

export async function hashFile(filePath) {
  const hash = createHash("sha256");
  let bytes = 0;
  const stream = createReadStream(filePath);
  stream.on("data", (chunk) => {
    hash.update(chunk);
    bytes += chunk.length;
  });
  await new Promise((resolve, reject) => {
    stream.on("error", reject);
    stream.on("end", resolve);
  });
  return { sha256: hash.digest("hex"), bytes };
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function listUserCollections(db) {
  const cursor = db.listCollections({}, { nameOnly: true });
  const infos = typeof cursor?.toArray === "function" ? await cursor.toArray() : [];
  return infos
    .filter(
      (info) =>
        info &&
        (info.type === undefined || info.type === "collection") &&
        typeof info.name === "string" &&
        info.name.length > 0 &&
        !info.name.startsWith("system.")
    )
    .map((info) => info.name)
    .sort((left, right) => left.localeCompare(right));
}

export async function createDatabaseBackup({ db, outputDir, apply = false } = {}) {
  if (!db) {
    throw new TypeError("A database connection is required to create a backup");
  }
  if (typeof outputDir !== "string" || outputDir.trim().length === 0) {
    throw new TypeError("A backup output directory is required");
  }

  const resolvedOutputDir = outputDir.trim();
  const collectionNames = await listUserCollections(db);
  const plannedCollections = [];

  for (const name of collectionNames) {
    const collection = db.collection(name);
    const count =
      typeof collection.countDocuments === "function" ? await collection.countDocuments({}) : 0;
    plannedCollections.push({ name, count: Number(count) || 0 });
  }

  if (!apply) {
    return {
      applied: false,
      outputDir: resolvedOutputDir,
      collections: plannedCollections.map((entry, index) => ({
        ...entry,
        file: archiveFilename(index),
      })),
      totalDocuments: plannedCollections.reduce((sum, entry) => sum + entry.count, 0),
      manifest: null,
    };
  }

  await mkdir(resolvedOutputDir, { recursive: true });
  const manifestPath = join(resolvedOutputDir, BACKUP_MANIFEST_FILENAME);
  if (await fileExists(manifestPath)) {
    throw new Error(
      "Backup destination already contains a manifest. Choose a new empty directory."
    );
  }

  const manifestCollections = [];
  let totalDocuments = 0;

  for (const [index, entry] of plannedCollections.entries()) {
    const file = archiveFilename(index);
    const filePath = join(resolvedOutputDir, file);
    const cursor = db.collection(entry.name).find({});
    let scanned = 0;

    const source = Readable.from(
      (async function* serializeDocuments() {
        for await (const document of cursor) {
          scanned += 1;
          yield serializeBackupDocument(document);
        }
      })()
    );

    await pipeline(source, createGzip({ level: 9 }), createWriteStream(filePath));

    if (scanned !== entry.count) {
      throw new Error(
        `Collection ${entry.name} changed while backing up (expected ${entry.count}, scanned ${scanned}). Retry the backup.`
      );
    }

    const { sha256, bytes } = await hashFile(filePath);
    manifestCollections.push({
      name: entry.name,
      file,
      count: scanned,
      bytes,
      sha256,
    });
    totalDocuments += scanned;
  }

  const manifest = {
    formatVersion: BACKUP_FORMAT_VERSION,
    createdAt: new Date().toISOString(),
    databaseName: typeof db.databaseName === "string" ? db.databaseName : "unknown",
    totalDocuments,
    collections: manifestCollections,
  };

  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return {
    applied: true,
    outputDir: resolvedOutputDir,
    collections: manifestCollections,
    totalDocuments,
    manifest,
  };
}

function validateManifest(manifest) {
  if (!manifest || typeof manifest !== "object") {
    throw new Error("Backup manifest is missing or invalid");
  }
  if (manifest.formatVersion !== BACKUP_FORMAT_VERSION) {
    throw new Error(`Unsupported backup format version: ${String(manifest.formatVersion)}`);
  }
  if (!Array.isArray(manifest.collections)) {
    throw new Error("Backup manifest collections list is invalid");
  }

  const seenFiles = new Set();
  const seenCollections = new Set();
  for (const entry of manifest.collections) {
    if (
      !entry ||
      typeof entry.name !== "string" ||
      !COLLECTION_NAME_PATTERN.test(entry.name) ||
      entry.name.startsWith("$") ||
      entry.name.startsWith("system.")
    ) {
      throw new Error("Backup manifest contains an invalid collection name");
    }
    if (seenCollections.has(entry.name)) {
      throw new Error(`Backup manifest lists collection ${entry.name} more than once`);
    }
    if (typeof entry.file !== "string" || !ARCHIVE_FILE_PATTERN.test(entry.file)) {
      throw new Error(`Backup manifest has an invalid archive file for ${entry.name}`);
    }
    if (seenFiles.has(entry.file)) {
      throw new Error(`Backup manifest reuses archive file ${entry.file}`);
    }
    if (!Number.isInteger(entry.count) || entry.count < 0) {
      throw new Error(`Backup manifest has an invalid count for ${entry.name}`);
    }
    if (typeof entry.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(entry.sha256)) {
      throw new Error(`Backup manifest has an invalid checksum for ${entry.name}`);
    }
    seenFiles.add(entry.file);
    seenCollections.add(entry.name);
  }
}

function omitId(document) {
  const { _id: _omitted, ...rest } = document;
  return rest;
}

function buildRestoreOperation(document, overwrite) {
  if (overwrite) {
    return {
      replaceOne: {
        filter: { _id: document._id },
        replacement: document,
        upsert: true,
      },
    };
  }

  return {
    updateOne: {
      filter: { _id: document._id },
      update: { $setOnInsert: omitId(document) },
      upsert: true,
    },
  };
}

export async function restoreDatabaseBackup({
  db,
  inputDir,
  apply = false,
  overwrite = false,
} = {}) {
  if (!db) {
    throw new TypeError("A database connection is required to restore a backup");
  }
  if (typeof inputDir !== "string" || inputDir.trim().length === 0) {
    throw new TypeError("A backup input directory is required");
  }

  const resolvedInputDir = inputDir.trim();
  const manifestPath = join(resolvedInputDir, BACKUP_MANIFEST_FILENAME);
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  validateManifest(manifest);

  const restoredCollections = [];
  let totalScanned = 0;
  let totalInserted = 0;
  let totalUpdated = 0;
  let totalSkipped = 0;

  for (const entry of manifest.collections) {
    const filePath = join(resolvedInputDir, entry.file);
    const checksum = await hashFile(filePath);
    if (checksum.sha256 !== entry.sha256) {
      throw new Error(`Checksum mismatch for archive file ${entry.file}`);
    }

    let scanned = 0;
    let inserted = 0;
    let updated = 0;
    let skipped = 0;
    const collection = apply ? db.collection(entry.name) : null;
    let pendingOperations = [];

    const flush = async () => {
      if (!apply || pendingOperations.length === 0) {
        pendingOperations = [];
        return;
      }
      const result = await collection.bulkWrite(pendingOperations, { ordered: false });
      inserted += Number(result?.upsertedCount) || 0;
      if (overwrite) {
        updated += Number(result?.matchedCount) || 0;
      } else {
        skipped += Number(result?.matchedCount) || 0;
      }
      pendingOperations = [];
    };

    const lines = createInterface({
      input: createReadStream(filePath).pipe(createGunzip()),
      crlfDelay: Infinity,
    });

    try {
      for await (const line of lines) {
        if (!line.trim()) {
          continue;
        }
        const document = parseBackupDocument(line);
        scanned += 1;
        if (apply) {
          pendingOperations.push(buildRestoreOperation(document, overwrite));
          if (pendingOperations.length >= RESTORE_BATCH_SIZE) {
            await flush();
          }
        }
      }
      await flush();
    } finally {
      lines.close();
    }

    if (scanned !== entry.count) {
      throw new Error(
        `Archive file ${entry.file} contains ${scanned} documents but manifest expects ${entry.count}`
      );
    }

    totalScanned += scanned;
    totalInserted += inserted;
    totalUpdated += updated;
    totalSkipped += skipped;
    restoredCollections.push({
      name: entry.name,
      file: entry.file,
      scanned,
      inserted,
      updated,
      skipped,
    });
  }

  return {
    applied: Boolean(apply),
    overwrite: Boolean(overwrite),
    inputDir: resolvedInputDir,
    collections: restoredCollections,
    totalScanned,
    totalInserted,
    totalUpdated,
    totalSkipped,
  };
}
