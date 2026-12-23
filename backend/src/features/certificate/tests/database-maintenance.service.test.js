import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getAdminAuthConfigStatus } from "../services/admin-auth.service.js";
import { runSetupCheck, syncCertificateIndexes } from "../services/database-maintenance.service.js";

const VALID_PASSWORD_HASH = `scrypt$${Buffer.alloc(16, 1).toString("base64url")}$${Buffer.alloc(64, 2).toString("base64url")}`;
const VALID_JWT_SECRET = "test-admin-jwt-secret-0123456789abcdef";

const VALID_ADMIN_ENV = Object.freeze({
  nodeEnv: "development",
  isProduction: false,
  adminUsername: "jamia-admin",
  adminPasswordHash: VALID_PASSWORD_HASH,
  adminJwtSecret: VALID_JWT_SECRET,
});

function createFakeModel({
  modelName = "FakeModel",
  collectionName = "fake_collection",
  expectedIndexes = [],
  actualIndexes = [],
  listError = null,
  createError = null,
} = {}) {
  const calls = { createIndexes: 0, listIndexes: 0, syncIndexes: 0 };

  return {
    calls,
    model: {
      modelName,
      collection: { collectionName },
      schema: {
        indexes() {
          return expectedIndexes.map((name) => [{ field: 1 }, { name }]);
        },
      },
      async createIndexes() {
        calls.createIndexes += 1;
        if (createError) {
          throw createError;
        }
        return actualIndexes;
      },
      async listIndexes() {
        calls.listIndexes += 1;
        if (listError) {
          throw listError;
        }
        return actualIndexes.map((name) => ({ name }));
      },
      async syncIndexes() {
        calls.syncIndexes += 1;
        throw new Error("syncIndexes must not be used because it can drop indexes");
      },
    },
  };
}

function createSetupHarness({ envConfig = VALID_ADMIN_ENV, overrides = {} } = {}) {
  const state = { connectCalls: 0, disconnectCalls: 0 };
  const course =
    overrides.course ??
    createFakeModel({
      modelName: "Course",
      collectionName: "courses",
      expectedIndexes: ["uniq_course_code", "uniq_course_name_ci"],
      actualIndexes: ["uniq_course_code", "uniq_course_name_ci"],
    });
  const settingsModel = overrides.settingsModel ?? {
    calls: [],
    async exists(filter) {
      this.calls.push(filter);
      return { _id: "settings-id" };
    },
  };
  const legacyStudentModel =
    overrides.legacyStudentModel ??
    createFakeModel({
      modelName: "Student",
      collectionName: "students",
      actualIndexes: ["_id_"],
    });

  return {
    state,
    course,
    settingsModel,
    legacyStudentModel,
    options: {
      envConfig,
      models: { Course: course.model },
      settingsModel,
      legacyStudentModel: legacyStudentModel.model,
      connectDb: async () => {
        state.connectCalls += 1;
      },
      disconnectDb: async () => {
        state.disconnectCalls += 1;
      },
      ...overrides.options,
    },
  };
}

describe("admin auth config status", () => {
  it("reports configured state without exposing credential values", () => {
    const status = getAdminAuthConfigStatus(VALID_ADMIN_ENV);

    assert.deepEqual(status, {
      configured: true,
      usernameConfigured: true,
      passwordHashConfigured: true,
      passwordHashValid: true,
      jwtSecretConfigured: true,
      jwtSecretValid: true,
      totpConfigured: false,
      totpValid: true,
    });

    const serialized = JSON.stringify(status);
    assert.equal(serialized.includes("jamia-admin"), false);
    assert.equal(serialized.includes(VALID_JWT_SECRET), false);
    assert.equal(serialized.includes("scrypt$"), false);
  });

  it("flags missing, malformed, and short auth configuration parts", () => {
    assert.deepEqual(getAdminAuthConfigStatus({}), {
      configured: false,
      usernameConfigured: false,
      passwordHashConfigured: false,
      passwordHashValid: false,
      jwtSecretConfigured: false,
      jwtSecretValid: false,
      totpConfigured: false,
      totpValid: true,
    });

    const invalidHash = getAdminAuthConfigStatus({
      ...VALID_ADMIN_ENV,
      adminPasswordHash: "plain-text",
      adminJwtSecret: "short",
    });
    assert.equal(invalidHash.configured, false);
    assert.equal(invalidHash.passwordHashConfigured, true);
    assert.equal(invalidHash.passwordHashValid, false);
    assert.equal(invalidHash.jwtSecretConfigured, true);
    assert.equal(invalidHash.jwtSecretValid, false);

    const invalidTotp = getAdminAuthConfigStatus({
      ...VALID_ADMIN_ENV,
      adminTotpSecret: "not-valid-base32!",
    });
    assert.equal(invalidTotp.configured, false);
    assert.equal(invalidTotp.totpConfigured, true);
    assert.equal(invalidTotp.totpValid, false);
  });
});

describe("certificate index sync service", () => {
  it("creates indexes without calling destructive syncIndexes and lists final indexes", async () => {
    const events = [];
    const course = createFakeModel({
      modelName: "Course",
      collectionName: "courses",
      expectedIndexes: ["uniq_course_code"],
      actualIndexes: ["_id_", "uniq_course_code"],
    });
    const settings = createFakeModel({
      modelName: "InstituteSettings",
      collectionName: "instituteSettings",
      expectedIndexes: ["uniq_institute_settings_key"],
      actualIndexes: ["uniq_institute_settings_key"],
    });

    const results = await syncCertificateIndexes({
      models: { Course: course.model, InstituteSettings: settings.model },
      connectDb: async () => {
        events.push("connect");
      },
      disconnectDb: async () => {
        events.push("disconnect");
      },
    });

    assert.deepEqual(events, ["connect", "disconnect"]);
    assert.deepEqual(results, [
      {
        model: "Course",
        collection: "courses",
        expectedIndexes: ["uniq_course_code"],
        indexes: ["_id_", "uniq_course_code"],
      },
      {
        model: "InstituteSettings",
        collection: "instituteSettings",
        expectedIndexes: ["uniq_institute_settings_key"],
        indexes: ["uniq_institute_settings_key"],
      },
    ]);
    assert.equal(course.calls.createIndexes, 1);
    assert.equal(course.calls.listIndexes, 1);
    assert.equal(course.calls.syncIndexes, 0);
    assert.equal(settings.calls.createIndexes, 1);
    assert.equal(settings.calls.syncIndexes, 0);
  });

  it("sanitizes database failures, names the model, and still disconnects", async () => {
    let disconnectCalls = 0;
    const broken = createFakeModel({
      modelName: "Course",
      collectionName: "courses",
      expectedIndexes: ["uniq_course_code"],
      createError: new Error("mongodb://admin:secret-pass@cluster.example.com failed"),
    });

    await assert.rejects(
      () =>
        syncCertificateIndexes({
          models: { Course: broken.model },
          connectDb: async () => {},
          disconnectDb: async () => {
            disconnectCalls += 1;
          },
        }),
      (error) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /^Failed to create indexes for Course: /);
        assert.equal(error.message.includes("secret-pass"), false);
        assert.equal(error.message.includes("mongodb://[REDACTED]@"), true);
        return true;
      }
    );

    assert.equal(disconnectCalls, 1);
  });
});

describe("setup check service", () => {
  it("passes a healthy setup and reports every check", async () => {
    const { options, state, course, settingsModel, legacyStudentModel } = createSetupHarness();

    const result = await runSetupCheck(options);

    assert.equal(result.ok, true);
    assert.equal(result.environment, "development");
    assert.equal(state.connectCalls, 1);
    assert.equal(state.disconnectCalls, 1);
    assert.equal(course.calls.createIndexes, 0);
    assert.equal(course.calls.listIndexes, 1);
    assert.equal(legacyStudentModel.calls.listIndexes, 1);
    assert.deepEqual(settingsModel.calls, [{ key: "institute" }]);

    assert.deepEqual(
      result.checks.map((check) => [check.name, check.status]),
      [
        ["adminAuth", "ok"],
        ["database", "ok"],
        ["indexes", "ok"],
        ["instituteSettings", "ok"],
        ["legacyStudents", "ok"],
      ]
    );
  });

  it("fails when expected indexes or the settings document are missing", async () => {
    const missingIndexModel = createFakeModel({
      modelName: "Course",
      collectionName: "courses",
      expectedIndexes: ["uniq_course_code", "uniq_course_name_ci"],
      actualIndexes: ["uniq_course_code"],
    });
    const { options } = createSetupHarness({
      overrides: {
        course: missingIndexModel,
        settingsModel: {
          async exists() {
            return null;
          },
        },
      },
    });

    const result = await runSetupCheck(options);

    assert.equal(result.ok, false);

    const indexesCheck = result.checks.find((check) => check.name === "indexes");
    assert.equal(indexesCheck.status, "error");
    assert.deepEqual(indexesCheck.details.models[0].missingIndexes, ["uniq_course_name_ci"]);
    assert.equal(indexesCheck.details.models[0].collectionExists, true);

    const settingsCheck = result.checks.find((check) => check.name === "instituteSettings");
    assert.equal(settingsCheck.status, "error");
    assert.equal(settingsCheck.details.present, false);
  });

  it("treats a missing collection as missing indexes without throwing", async () => {
    const namespaceError = new Error("ns does not exist");
    namespaceError.code = 26;
    namespaceError.codeName = "NamespaceNotFound";
    const missingCollection = createFakeModel({
      modelName: "Course",
      collectionName: "courses",
      expectedIndexes: ["uniq_course_code"],
      listError: namespaceError,
    });
    const { options } = createSetupHarness({
      overrides: { course: missingCollection },
    });

    const result = await runSetupCheck(options);

    assert.equal(result.ok, false);
    const indexesCheck = result.checks.find((check) => check.name === "indexes");
    assert.equal(indexesCheck.status, "error");
    assert.equal(indexesCheck.details.models[0].collectionExists, false);
    assert.deepEqual(indexesCheck.details.models[0].missingIndexes, ["uniq_course_code"]);
    assert.equal("error" in indexesCheck.details.models[0], false);
  });

  it("reports database connection failure safely and skips collection checks", async () => {
    let modelListCalls = 0;
    const { options, settingsModel } = createSetupHarness();
    options.models = {
      Course: {
        schema: {
          indexes() {
            return [];
          },
        },
        async listIndexes() {
          modelListCalls += 1;
          return [];
        },
      },
    };
    options.connectDb = async () => {
      throw new Error("mongodb://admin:secret-pass@cluster.example.com timed out");
    };

    const result = await runSetupCheck(options);

    assert.equal(result.ok, false);
    assert.equal(modelListCalls, 0);
    assert.equal(settingsModel.calls.length, 0);

    const dbCheck = result.checks.find((check) => check.name === "database");
    assert.equal(dbCheck.status, "error");
    assert.equal(dbCheck.details.message.includes("secret-pass"), false);
    assert.equal(dbCheck.details.message.includes("mongodb://[REDACTED]@"), true);
    assert.equal(
      result.checks.some((check) => check.name === "indexes"),
      false
    );
  });

  it("warns about missing admin auth in development but errors in production", async () => {
    const missingAdminEnv = {
      nodeEnv: "development",
      isProduction: false,
      adminUsername: "",
      adminPasswordHash: "",
      adminJwtSecret: "",
    };
    const { options: devOptions } = createSetupHarness({ envConfig: missingAdminEnv });
    const devResult = await runSetupCheck(devOptions);

    assert.equal(devResult.ok, true);
    assert.equal(devResult.checks[0].name, "adminAuth");
    assert.equal(devResult.checks[0].status, "warning");
    assert.equal(devResult.checks[0].details.configured, false);

    const { options: prodOptions } = createSetupHarness({
      envConfig: { ...missingAdminEnv, nodeEnv: "production", isProduction: true },
    });
    const prodResult = await runSetupCheck(prodOptions);

    assert.equal(prodResult.ok, false);
    assert.equal(prodResult.checks[0].status, "error");
    assert.equal(prodResult.environment, "production");
  });

  it("warns when the legacy students collection is absent", async () => {
    const namespaceError = new Error("ns does not exist");
    namespaceError.code = 26;
    const legacyMissing = createFakeModel({
      modelName: "Student",
      collectionName: "students",
      listError: namespaceError,
    });
    const { options } = createSetupHarness({
      overrides: { legacyStudentModel: legacyMissing },
    });

    const result = await runSetupCheck(options);

    assert.equal(result.ok, true);
    const legacyCheck = result.checks.find((check) => check.name === "legacyStudents");
    assert.equal(legacyCheck.status, "warning");
    assert.equal(legacyCheck.details.present, false);
  });

  it("adds a warning when disconnecting fails after checks complete", async () => {
    const { options } = createSetupHarness();
    options.disconnectDb = async () => {
      throw new Error("disconnect failed");
    };

    const result = await runSetupCheck(options);

    assert.equal(result.ok, true);
    const disconnectCheck = result.checks.find((check) => check.name === "databaseDisconnect");
    assert.equal(disconnectCheck.status, "warning");
    assert.equal(disconnectCheck.details.message, "disconnect failed");
  });
});
