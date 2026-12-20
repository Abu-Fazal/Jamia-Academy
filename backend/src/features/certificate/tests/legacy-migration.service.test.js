import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildLegacyStudentMigrationPlan,
  runLegacyStudentMigration,
} from "../services/legacy-migration.service.js";

const LEGACY_DOCUMENTS = Object.freeze([
  {
    _id: "legacy-1",
    NAME: "  Saqib   Tauqueer ",
    "FATHER/GUARDIAN": " Mohammad   Tauqueer ",
    COURSE: " ADVANCED   EXCEL ",
  },
  {
    _id: "legacy-2",
    NAME: "saqib tauqueer",
    "FATHER/GUARDIAN": "MOHAMMAD TAUQUEER",
    COURSE: "ADVANCED EXCEL",
  },
  {
    _id: "legacy-3",
    NAME: "Rahul Kumar",
    "FATHER/GUARDIAN": "Suresh Kumar",
    COURSE: " TALLY PRIME ",
  },
  {
    _id: "legacy-4",
    NAME: "A",
    "FATHER/GUARDIAN": "Valid Father",
    COURSE: "EXCEL",
  },
  {
    _id: "legacy-5",
    NAME: 123,
    "FATHER/GUARDIAN": "",
    COURSE: "",
  },
  {
    _id: "legacy-6",
    NAME: "Neha Singh",
    "FATHER/GUARDIAN": "Raj Singh",
    COURSE: "ADVANCED EXCEL",
  },
]);

function createMigrationHarness({
  legacyStudents = LEGACY_DOCUMENTS,
  existingStudents = [],
  createImpl,
  loadError = null,
} = {}) {
  const state = {
    connectCalls: 0,
    disconnectCalls: 0,
    creates: [],
    findCalls: 0,
  };

  const repository = {
    async findAll() {
      state.findCalls += 1;
      return existingStudents;
    },
    async create(data) {
      state.creates.push(data);
      if (createImpl) {
        return createImpl(data, state.creates.length);
      }
      return { _id: `created-${state.creates.length}`, ...data };
    },
  };

  return {
    state,
    options: {
      studentRepository: repository,
      loadLegacyStudents: async () => {
        if (loadError) {
          throw loadError;
        }
        return legacyStudents;
      },
      connectDb: async () => {
        state.connectCalls += 1;
      },
      disconnectDb: async () => {
        state.disconnectCalls += 1;
      },
    },
  };
}

describe("legacy student migration plan", () => {
  it("normalizes, validates, deduplicates, and matches existing students", () => {
    const plan = buildLegacyStudentMigrationPlan(LEGACY_DOCUMENTS, [
      {
        fullName: "  rahul   kumar ",
        fatherName: "Suresh Kumar",
      },
    ]);

    assert.equal(plan.scanned, 6);
    assert.equal(plan.validRecords, 4);
    assert.equal(plan.duplicateLegacyRecords, 1);
    assert.equal(plan.alreadyMigratedRecords, 1);
    assert.equal(plan.existingStudents, 1);
    assert.equal(plan.invalidRecords.length, 2);
    assert.deepEqual(
      plan.invalidRecords.map((record) => record.legacyId),
      ["legacy-4", "legacy-5"]
    );
    assert.match(plan.invalidRecords[0].reasons.join(" "), /Full name/);

    assert.deepEqual(plan.pendingStudents, [
      {
        legacyId: "legacy-6",
        fullName: "Neha Singh",
        fatherName: "Raj Singh",
        normalizedFullName: "neha singh",
        normalizedFatherName: "raj singh",
      },
      {
        legacyId: "legacy-1",
        fullName: "Saqib Tauqueer",
        fatherName: "Mohammad Tauqueer",
        normalizedFullName: "saqib tauqueer",
        normalizedFatherName: "mohammad tauqueer",
      },
    ]);

    assert.deepEqual(plan.distinctCourses, [
      { name: "ADVANCED EXCEL", legacyRecordCount: 3 },
      { name: "EXCEL", legacyRecordCount: 1 },
      { name: "TALLY PRIME", legacyRecordCount: 1 },
    ]);
  });
});

describe("legacy student migration service", () => {
  it("runs as a read-only dry run by default", async () => {
    const { state, options } = createMigrationHarness({
      existingStudents: [{ fullName: "Rahul Kumar", fatherName: "Suresh Kumar" }],
    });

    const result = await runLegacyStudentMigration(options);

    assert.equal(state.connectCalls, 1);
    assert.equal(state.disconnectCalls, 1);
    assert.equal(state.findCalls, 1);
    assert.equal(state.creates.length, 0);

    assert.equal(result.applied, false);
    assert.equal(result.pendingNewStudents, 2);
    assert.equal(result.createdCount, 0);
    assert.deepEqual(result.createdStudents, []);
    assert.deepEqual(result.createFailures, []);
    assert.equal("pendingStudents" in result, false);
  });

  it("creates only pending students with normalized identity fields in apply mode", async () => {
    const { state, options } = createMigrationHarness({
      legacyStudents: [LEGACY_DOCUMENTS[0], LEGACY_DOCUMENTS[5]],
      apply: true,
    });

    const result = await runLegacyStudentMigration({ ...options, apply: true });

    assert.equal(state.creates.length, 2);
    assert.deepEqual(result.createdStudents, [
      {
        legacyId: "legacy-6",
        studentId: "created-1",
      },
      {
        legacyId: "legacy-1",
        studentId: "created-2",
      },
    ]);

    assert.deepEqual(state.creates[0], {
      fullName: "Neha Singh",
      fatherName: "Raj Singh",
      normalizedFullName: "neha singh",
      normalizedFatherName: "raj singh",
    });
    assert.deepEqual(state.creates[1], {
      fullName: "Saqib Tauqueer",
      fatherName: "Mohammad Tauqueer",
      normalizedFullName: "saqib tauqueer",
      normalizedFatherName: "mohammad tauqueer",
    });

    assert.equal(result.applied, true);
    assert.equal(result.createdCount, 2);
    assert.equal(result.createFailures.length, 0);
    assert.equal(state.disconnectCalls, 1);
  });

  it("does not duplicate students that are already migrated", async () => {
    const { state, options } = createMigrationHarness({
      legacyStudents: [LEGACY_DOCUMENTS[0]],
      existingStudents: [
        {
          fullName: "Saqib Tauqueer",
          fatherName: "Mohammad Tauqueer",
          normalizedFullName: "saqib tauqueer",
          normalizedFatherName: "mohammad tauqueer",
        },
      ],
    });

    const result = await runLegacyStudentMigration({ ...options, apply: true });

    assert.equal(state.creates.length, 0);
    assert.equal(result.alreadyMigratedRecords, 1);
    assert.equal(result.pendingNewStudents, 0);
    assert.equal(result.createdCount, 0);
  });

  it("continues after individual create failures and sanitizes error messages", async () => {
    const { state, options } = createMigrationHarness({
      legacyStudents: [LEGACY_DOCUMENTS[0], LEGACY_DOCUMENTS[5]],
      createImpl: async (_data, attempt) => {
        if (attempt === 2) {
          throw new Error("mongodb://admin:secret-pass@cluster.example.com duplicate key");
        }
        return { _id: "created-1" };
      },
    });

    const result = await runLegacyStudentMigration({ ...options, apply: true });

    assert.equal(state.creates.length, 2);
    assert.equal(result.createdCount, 1);
    assert.equal(result.createFailures.length, 1);
    assert.equal(result.createFailures[0].legacyId, "legacy-1");
    assert.equal(result.createFailures[0].message.includes("secret-pass"), false);
    assert.equal(result.createFailures[0].message.includes("mongodb://[REDACTED]@"), true);
    assert.equal(state.disconnectCalls, 1);
  });

  it("always disconnects and rethrows loader failures", async () => {
    const { state, options } = createMigrationHarness({
      loadError: new Error("database read failed"),
    });

    await assert.rejects(() => runLegacyStudentMigration(options), {
      message: "database read failed",
    });
    assert.equal(state.connectCalls, 1);
    assert.equal(state.disconnectCalls, 1);
  });
});
