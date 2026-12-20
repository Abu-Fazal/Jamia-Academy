import {
  connectToDatabase,
  disconnectFromDatabase,
  sanitizeDatabaseError,
} from "../../../config/database.js";
import { Student } from "../models/student.model.js";
import { createStudentRepository } from "../repositories/student.repository.js";
import { normalizeDisplayText, normalizeText } from "../utils/normalize-student-data.js";
import { createStudentSchema } from "../validators/student.validation.js";

function buildIdentityKey(normalizedFullName, normalizedFatherName) {
  return `${normalizedFullName}\u0000${normalizedFatherName}`;
}

async function loadLegacyStudentDocuments() {
  return Student.find({})
    .select({ _id: 1, NAME: 1, "FATHER/GUARDIAN": 1, COURSE: 1 })
    .sort({ _id: 1 })
    .lean();
}

export function buildLegacyStudentMigrationPlan(legacyStudents = [], existingStudents = []) {
  const existingKeys = new Set();

  for (const student of Array.isArray(existingStudents) ? existingStudents : []) {
    const normalizedFullName =
      student?.normalizedFullName ?? normalizeText(student?.fullName ?? "");
    const normalizedFatherName =
      student?.normalizedFatherName ?? normalizeText(student?.fatherName ?? "");

    if (normalizedFullName && normalizedFatherName) {
      existingKeys.add(buildIdentityKey(normalizedFullName, normalizedFatherName));
    }
  }

  const seenLegacyKeys = new Set();
  const pendingByKey = new Map();
  const invalidRecords = [];
  const courseCounts = new Map();
  let scanned = 0;
  let validRecords = 0;
  let duplicateLegacyRecords = 0;
  let alreadyMigratedRecords = 0;

  for (const raw of Array.isArray(legacyStudents) ? legacyStudents : []) {
    scanned += 1;

    const legacyId = raw?._id !== undefined && raw?._id !== null ? String(raw._id) : "";
    const fullName = normalizeDisplayText(raw?.NAME);
    const fatherName = normalizeDisplayText(raw?.["FATHER/GUARDIAN"]);
    const courseName = normalizeDisplayText(raw?.COURSE);

    if (courseName) {
      courseCounts.set(courseName, (courseCounts.get(courseName) ?? 0) + 1);
    }

    const parsed = createStudentSchema.safeParse({ fullName, fatherName });
    if (!parsed.success) {
      invalidRecords.push({
        legacyId,
        reasons: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`),
      });
      continue;
    }

    validRecords += 1;

    const normalizedFullName = normalizeText(parsed.data.fullName);
    const normalizedFatherName = normalizeText(parsed.data.fatherName);
    const identityKey = buildIdentityKey(normalizedFullName, normalizedFatherName);

    if (existingKeys.has(identityKey)) {
      alreadyMigratedRecords += 1;
      continue;
    }

    if (seenLegacyKeys.has(identityKey)) {
      duplicateLegacyRecords += 1;
      continue;
    }

    seenLegacyKeys.add(identityKey);
    pendingByKey.set(identityKey, {
      legacyId,
      fullName: parsed.data.fullName,
      fatherName: parsed.data.fatherName,
      normalizedFullName,
      normalizedFatherName,
    });
  }

  const pendingStudents = Array.from(pendingByKey.values()).sort((left, right) =>
    left.fullName.localeCompare(right.fullName)
  );

  const distinctCourses = Array.from(courseCounts.entries())
    .map(([name, legacyRecordCount]) => ({ name, legacyRecordCount }))
    .sort((left, right) => left.name.localeCompare(right.name));

  return {
    scanned,
    validRecords,
    invalidRecords,
    duplicateLegacyRecords,
    existingStudents: Array.isArray(existingStudents) ? existingStudents.length : 0,
    alreadyMigratedRecords,
    pendingStudents,
    distinctCourses,
  };
}

export async function runLegacyStudentMigration({
  apply = false,
  connectDb = connectToDatabase,
  disconnectDb = disconnectFromDatabase,
  studentRepository = createStudentRepository(),
  loadLegacyStudents = loadLegacyStudentDocuments,
} = {}) {
  await connectDb();

  let result;
  let primaryError;

  try {
    const [legacyStudents, existingStudents] = await Promise.all([
      loadLegacyStudents(),
      studentRepository.findAll(),
    ]);

    const plan = buildLegacyStudentMigrationPlan(legacyStudents, existingStudents);
    const createdStudents = [];
    const createFailures = [];

    if (apply) {
      for (const student of plan.pendingStudents) {
        try {
          const created = await studentRepository.create({
            fullName: student.fullName,
            fatherName: student.fatherName,
            normalizedFullName: student.normalizedFullName,
            normalizedFatherName: student.normalizedFatherName,
          });

          createdStudents.push({
            legacyId: student.legacyId,
            studentId:
              created?._id !== undefined && created?._id !== null ? String(created._id) : undefined,
          });
        } catch (error) {
          createFailures.push({
            legacyId: student.legacyId,
            message: sanitizeDatabaseError(error),
          });
        }
      }
    }

    const { pendingStudents, ...summary } = plan;

    result = {
      applied: Boolean(apply),
      ...summary,
      pendingNewStudents: pendingStudents.length,
      createdCount: createdStudents.length,
      createdStudents,
      createFailures,
    };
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

  return result;
}
