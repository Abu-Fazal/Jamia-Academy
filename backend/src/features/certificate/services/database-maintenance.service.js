import {
  connectToDatabase,
  disconnectFromDatabase,
  sanitizeDatabaseError,
} from "../../../config/database.js";
import { env } from "../../../config/env.js";
import { INSTITUTE_SETTINGS_KEY } from "../certificate.constants.js";
import { CertificateCounter } from "../models/certificate-counter.model.js";
import { CertificateStudent } from "../models/certificate-student.model.js";
import { Certificate } from "../models/certificate.model.js";
import { Course } from "../models/course.model.js";
import { InstituteSettings } from "../models/institute-settings.model.js";
import { Student } from "../models/student.model.js";
import { getAdminAuthConfigStatus } from "./admin-auth.service.js";

export const CERTIFICATE_INDEX_MODELS = Object.freeze({
  Course,
  CertificateStudent,
  Certificate,
  CertificateCounter,
  InstituteSettings,
});

const NAMESPACE_NOT_FOUND_CODE = 26;
const NAMESPACE_NOT_FOUND_NAME = "NamespaceNotFound";

function isNamespaceNotFoundError(error) {
  return error?.code === NAMESPACE_NOT_FOUND_CODE || error?.codeName === NAMESPACE_NOT_FOUND_NAME;
}

function getCollectionName(model) {
  return (
    model?.collection?.collectionName || model?.collection?.name || model?.modelName || "unknown"
  );
}

function getExpectedIndexNames(model) {
  const schemaIndexes = typeof model?.schema?.indexes === "function" ? model.schema.indexes() : [];

  return schemaIndexes
    .map(([, options]) => options?.name)
    .filter((name) => typeof name === "string" && name.length > 0);
}

async function listIndexNames(model) {
  if (typeof model?.listIndexes !== "function") {
    throw new TypeError("Model does not support listing indexes");
  }

  try {
    const indexes = await model.listIndexes();

    return {
      collectionExists: true,
      names: (Array.isArray(indexes) ? indexes : [])
        .map((index) => index?.name)
        .filter((name) => typeof name === "string" && name.length > 0),
    };
  } catch (error) {
    if (isNamespaceNotFoundError(error)) {
      return { collectionExists: false, names: [] };
    }

    throw error;
  }
}

function buildAdminAuthCheck(envConfig) {
  const status = getAdminAuthConfigStatus(envConfig);
  const productionRequired = Boolean(envConfig?.isProduction);

  return {
    name: "adminAuth",
    status: status.configured ? "ok" : productionRequired ? "error" : "warning",
    details: { ...status, productionRequired },
  };
}

async function buildIndexesCheck(models) {
  const modelResults = [];
  let hasError = false;

  for (const [name, model] of Object.entries(models)) {
    const expectedIndexes = getExpectedIndexNames(model);
    const collection = getCollectionName(model);

    try {
      const listed = await listIndexNames(model);
      const actualSet = new Set(listed.names);
      const missingIndexes = expectedIndexes.filter((indexName) => !actualSet.has(indexName));
      const status = missingIndexes.length > 0 ? "error" : "ok";

      if (status === "error") {
        hasError = true;
      }

      modelResults.push({
        model: name,
        collection,
        status,
        collectionExists: listed.collectionExists,
        expectedIndexes,
        actualIndexes: listed.names,
        missingIndexes,
      });
    } catch (error) {
      hasError = true;
      modelResults.push({
        model: name,
        collection,
        status: "error",
        collectionExists: false,
        expectedIndexes,
        actualIndexes: [],
        missingIndexes: expectedIndexes,
        error: sanitizeDatabaseError(error),
      });
    }
  }

  return {
    name: "indexes",
    status: hasError ? "error" : "ok",
    details: { models: modelResults },
  };
}

async function buildSettingsCheck(settingsModel) {
  try {
    if (typeof settingsModel?.exists !== "function") {
      throw new TypeError("Settings model does not support existence checks");
    }

    const existing = await settingsModel.exists({ key: INSTITUTE_SETTINGS_KEY });
    const present = Boolean(existing);

    return {
      name: "instituteSettings",
      status: present ? "ok" : "error",
      details: { key: INSTITUTE_SETTINGS_KEY, present },
    };
  } catch (error) {
    return {
      name: "instituteSettings",
      status: "error",
      details: {
        key: INSTITUTE_SETTINGS_KEY,
        present: false,
        error: sanitizeDatabaseError(error),
      },
    };
  }
}

async function buildLegacyStudentsCheck(legacyStudentModel) {
  try {
    const listed = await listIndexNames(legacyStudentModel);

    return {
      name: "legacyStudents",
      status: listed.collectionExists ? "ok" : "warning",
      details: {
        collection: getCollectionName(legacyStudentModel),
        present: listed.collectionExists,
      },
    };
  } catch (error) {
    return {
      name: "legacyStudents",
      status: "warning",
      details: {
        collection: getCollectionName(legacyStudentModel),
        present: false,
        error: sanitizeDatabaseError(error),
      },
    };
  }
}

export async function syncCertificateIndexes({
  models = CERTIFICATE_INDEX_MODELS,
  connectDb = connectToDatabase,
  disconnectDb = disconnectFromDatabase,
} = {}) {
  await connectDb();

  let results = [];
  let primaryError = null;

  try {
    for (const [name, model] of Object.entries(models)) {
      try {
        if (typeof model?.createIndexes !== "function") {
          throw new TypeError("Model does not support creating indexes");
        }

        // Use createIndexes (not syncIndexes) so existing indexes are never dropped.
        await model.createIndexes();
        const listed = await listIndexNames(model);

        results.push({
          model: name,
          collection: getCollectionName(model),
          expectedIndexes: getExpectedIndexNames(model),
          indexes: listed.names,
        });
      } catch (error) {
        throw new Error(`Failed to create indexes for ${name}: ${sanitizeDatabaseError(error)}`);
      }
    }
  } catch (error) {
    primaryError = error;
  }

  try {
    await disconnectDb();
  } catch (error) {
    if (!primaryError) {
      primaryError = error;
    }
  }

  if (primaryError) {
    throw primaryError;
  }

  return results;
}

export async function runSetupCheck({
  envConfig = env,
  models = CERTIFICATE_INDEX_MODELS,
  settingsModel = InstituteSettings,
  legacyStudentModel = Student,
  connectDb = connectToDatabase,
  disconnectDb = disconnectFromDatabase,
} = {}) {
  const checks = [buildAdminAuthCheck(envConfig)];
  const environment = envConfig?.nodeEnv ?? "unknown";
  let result;

  try {
    try {
      await connectDb();
      checks.push({
        name: "database",
        status: "ok",
        details: { database: "jamia_academy" },
      });
    } catch (error) {
      checks.push({
        name: "database",
        status: "error",
        details: { message: sanitizeDatabaseError(error) },
      });
      result = { ok: false, environment, checks };
      return result;
    }

    checks.push(await buildIndexesCheck(models));
    checks.push(await buildSettingsCheck(settingsModel));
    checks.push(await buildLegacyStudentsCheck(legacyStudentModel));

    result = {
      ok: checks.every((check) => check.status !== "error"),
      environment,
      checks,
    };
    return result;
  } finally {
    try {
      await disconnectDb();
    } catch (error) {
      if (result) {
        checks.push({
          name: "databaseDisconnect",
          status: "warning",
          details: { message: sanitizeDatabaseError(error) },
        });
      }
    }
  }
}
