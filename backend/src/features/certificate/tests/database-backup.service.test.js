import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { access, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import mongoose from "mongoose";
import {
  createDatabaseBackup,
  parseBackupDocument,
  restoreDatabaseBackup,
  serializeBackupDocument,
} from "../services/database-backup.service.js";

const tempDirs = [];

after(async () => {
  for (const dir of tempDirs) {
    await rm(dir, { recursive: true, force: true });
  }
});

function createFakeCursor(documents) {
  return {
    async *[Symbol.asyncIterator]() {
      for (const document of documents) {
        yield document;
      }
    },
  };
}

function createFakeDatabase(initialCollections = {}) {
  const collections = new Map(
    Object.entries(initialCollections).map(([name, documents]) => [
      name,
      documents.map((document) => ({ ...document })),
    ])
  );
  const stats = { listCalls: 0, bulkWriteCalls: 0 };

  return {
    stats,
    collections,
    databaseName: "test_database",
    listCollections() {
      stats.listCalls += 1;
      return {
        async toArray() {
          return Array.from(collections.keys()).map((name) => ({
            name,
            type: "collection",
          }));
        },
      };
    },
    collection(name) {
      if (!collections.has(name)) {
        collections.set(name, []);
      }
      const documents = collections.get(name);
      return {
        async countDocuments() {
          return documents.length;
        },
        find() {
          return createFakeCursor(documents);
        },
        async bulkWrite(operations) {
          stats.bulkWriteCalls += 1;
          let upsertedCount = 0;
          let matchedCount = 0;
          for (const operation of operations) {
            if (operation.replaceOne) {
              const { filter, replacement } = operation.replaceOne;
              const index = documents.findIndex((doc) => String(doc._id) === String(filter._id));
              if (index >= 0) {
                documents[index] = replacement;
                matchedCount += 1;
              } else {
                documents.push(replacement);
                upsertedCount += 1;
              }
              continue;
            }
            if (operation.updateOne) {
              const { filter, update } = operation.updateOne;
              const existing = documents.find((doc) => String(doc._id) === String(filter._id));
              if (existing) {
                matchedCount += 1;
              } else {
                documents.push({ _id: filter._id, ...update.$setOnInsert });
                upsertedCount += 1;
              }
            }
          }
          return { upsertedCount, matchedCount };
        },
      };
    },
  };
}

function sampleDocuments() {
  return {
    certificates: [
      {
        _id: new mongoose.Types.ObjectId("64b000000000000000000001"),
        certificateNo: "JA/1",
        issueDate: new Date("2026-01-02T00:00:00.000Z"),
        status: "issued",
      },
      {
        _id: new mongoose.Types.ObjectId("64b000000000000000000002"),
        certificateNo: "JA/2",
        issueDate: new Date("2026-02-03T00:00:00.000Z"),
        status: "revoked",
      },
    ],
    courses: [
      {
        _id: new mongoose.Types.ObjectId("64b000000000000000000003"),
        name: "ADVANCED EXCEL",
      },
    ],
  };
}

describe("database backup and restore service", () => {
  it("round-trips Mongo extended JSON documents", () => {
    const document = sampleDocuments().certificates[0];
    const line = serializeBackupDocument(document).trim();
    const parsed = parseBackupDocument(line);

    assert.ok(parsed._id instanceof mongoose.Types.ObjectId);
    assert.equal(String(parsed._id), String(document._id));
    assert.equal(parsed.issueDate.toISOString(), document.issueDate.toISOString());
    assert.throws(() => parseBackupDocument(JSON.stringify({ value: 1 })), /missing an _id/);
  });

  it("defaults to a read-only dry run without creating files", async () => {
    const dir = await mkdtemp(join(tmpdir(), "jamia-backup-dry-"));
    tempDirs.push(dir);
    const outputDir = join(dir, "backup");
    const db = createFakeDatabase(sampleDocuments());

    const result = await createDatabaseBackup({ db, outputDir });

    assert.equal(result.applied, false);
    assert.equal(result.totalDocuments, 3);
    assert.equal(result.collections[0].count, 2);
    await assert.rejects(() => access(join(outputDir, "manifest.json")));
  });

  it("writes checksummed archives and restores without deleting existing data", async () => {
    const dir = await mkdtemp(join(tmpdir(), "jamia-backup-apply-"));
    tempDirs.push(dir);
    const outputDir = join(dir, "backup");
    const sourceDb = createFakeDatabase(sampleDocuments());

    const backup = await createDatabaseBackup({
      db: sourceDb,
      outputDir,
      apply: true,
    });
    assert.equal(backup.applied, true);
    assert.equal(backup.manifest.formatVersion, 1);
    assert.equal(backup.totalDocuments, 3);

    const manifest = JSON.parse(await readFile(join(outputDir, "manifest.json"), "utf8"));
    for (const entry of manifest.collections) {
      const bytes = await readFile(join(outputDir, entry.file));
      const expected = createHash("sha256").update(bytes).digest("hex");
      assert.equal(expected, entry.sha256);
    }

    const targetDb = createFakeDatabase();
    const dryRun = await restoreDatabaseBackup({
      db: targetDb,
      inputDir: outputDir,
    });
    assert.equal(dryRun.applied, false);
    assert.equal(dryRun.totalScanned, 3);
    assert.equal(targetDb.stats.bulkWriteCalls, 0);

    const applied = await restoreDatabaseBackup({
      db: targetDb,
      inputDir: outputDir,
      apply: true,
    });
    assert.equal(applied.applied, true);
    assert.equal(applied.totalInserted, 3);
    const restoredCertificate = targetDb.collections
      .get("certificates")
      .find((doc) => String(doc._id) === "64b000000000000000000001");
    assert.ok(restoredCertificate._id instanceof mongoose.Types.ObjectId);
    assert.equal(restoredCertificate.issueDate.toISOString(), "2026-01-02T00:00:00.000Z");

    const existingId = new mongoose.Types.ObjectId("64b000000000000000000001");
    const existingDb = createFakeDatabase({
      certificates: [{ _id: existingId, certificateNo: "EXISTING" }],
    });
    const skipped = await restoreDatabaseBackup({
      db: existingDb,
      inputDir: outputDir,
      apply: true,
    });
    const skippedCollection = skipped.collections.find((entry) => entry.name === "certificates");
    assert.equal(skippedCollection.inserted, 1);
    assert.equal(skippedCollection.skipped, 1);
    assert.equal(existingDb.collections.get("certificates").length, 2);
    assert.equal(
      existingDb.collections
        .get("certificates")
        .some((doc) => String(doc._id) === String(existingId) && doc.certificateNo === "EXISTING"),
      true
    );

    const overwriteDb = createFakeDatabase({
      certificates: [{ _id: existingId, certificateNo: "EXISTING" }],
    });
    const overwritten = await restoreDatabaseBackup({
      db: overwriteDb,
      inputDir: outputDir,
      apply: true,
      overwrite: true,
    });
    const overwrittenCollection = overwritten.collections.find(
      (entry) => entry.name === "certificates"
    );
    assert.equal(overwrittenCollection.updated, 1);
    assert.equal(
      overwriteDb.collections
        .get("certificates")
        .find((doc) => String(doc._id) === String(existingId)).certificateNo,
      "JA/1"
    );
  });

  it("rejects tampered archives and existing backup destinations", async () => {
    const dir = await mkdtemp(join(tmpdir(), "jamia-backup-tamper-"));
    tempDirs.push(dir);
    const outputDir = join(dir, "backup");
    await createDatabaseBackup({
      db: createFakeDatabase(sampleDocuments()),
      outputDir,
      apply: true,
    });

    await assert.rejects(
      () =>
        createDatabaseBackup({
          db: createFakeDatabase(sampleDocuments()),
          outputDir,
          apply: true,
        }),
      /already contains a manifest/
    );

    const manifestPath = join(outputDir, "manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
    manifest.collections[0].sha256 = "0".repeat(64);
    await writeFile(manifestPath, JSON.stringify(manifest), "utf8");

    const targetDb = createFakeDatabase();
    await assert.rejects(
      () => restoreDatabaseBackup({ db: targetDb, inputDir: outputDir }),
      /Checksum mismatch/
    );
    assert.equal(targetDb.stats.bulkWriteCalls, 0);
  });
});
