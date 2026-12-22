import {
  connectToDatabase,
  disconnectFromDatabase,
  sanitizeDatabaseError,
} from "../../../config/database.js";
import {
  CERTIFICATE_PREFIX_PATTERN,
  CERTIFICATE_STATUS,
  COURSE_CODE_PATTERN,
  COURSE_DURATION_LIMITS,
  DEFAULT_CERTIFICATE_GRADE,
  GRADE_PATTERN,
  INSTITUTE_SETTINGS_KEY,
  REGISTRATION_NO_PATTERN,
  SKILLS_LIMITS,
} from "../certificate.constants.js";
import { createCertificateRepository } from "../certificate.repository.js";
import { createCourseRepository } from "../repositories/course.repository.js";
import { createInstituteSettingsRepository } from "../repositories/institute-settings.repository.js";
import { createStudentRepository } from "../repositories/student.repository.js";
import {
  normalizeUniqueStringList,
  normalizeUpperText,
} from "../utils/normalize-certificate-data.js";
import {
  normalizeDisplayText,
  normalizeIdentityKey,
  normalizeText,
} from "../utils/normalize-student-data.js";
import { createStudentSchema } from "../validators/student.validation.js";
import { dateOnlySchema } from "../validators/validation.utils.js";
import { calculateCourseEndDate } from "./certificate-date.service.js";
import { createCertificateNumberService } from "./certificate-number.service.js";
import { createCertificateTokenService } from "./certificate-token.service.js";

const CSV_COLUMNS = Object.freeze([
  "fullName",
  "fatherName",
  "courseName",
  "skills",
  "durationMonths",
  "courseStartDate",
  "courseEndDate",
  "issueDate",
  "grade",
]);

const REQUIRED_CSV_COLUMNS = Object.freeze([
  "fullName",
  "fatherName",
  "courseName",
  "courseStartDate",
]);

const CSV_COLUMN_LOOKUP = new Map(CSV_COLUMNS.map((column) => [column.toLowerCase(), column]));

function isDuplicateKeyError(error) {
  return error?.code === 11000 || error?.cause?.code === 11000;
}

function toIdString(value) {
  if (value === undefined || value === null) {
    return "";
  }

  if (typeof value === "object") {
    if (value._id !== undefined && value._id !== null) {
      return String(value._id);
    }
  }

  return String(value);
}

function toDateKey(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }

  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }

  return "";
}

function readCsvRecords(text) {
  const input = String(text ?? "").replace(/^\uFEFF/, "");
  const records = [];
  let fields = [];
  let field = "";
  let inQuotes = false;
  let line = 1;
  let rowLine = 1;
  let index = 0;

  while (index < input.length) {
    const character = input[index];

    if (inQuotes) {
      if (character === '"') {
        if (input[index + 1] === '"') {
          field += '"';
          index += 2;
          continue;
        }

        inQuotes = false;
        index += 1;
        continue;
      }

      if (character === "\n") {
        line += 1;
      }

      field += character;
      index += 1;
      continue;
    }

    if (character === '"' && field.length === 0) {
      inQuotes = true;
      index += 1;
      continue;
    }

    if (character === ",") {
      fields.push(field);
      field = "";
      index += 1;
      continue;
    }

    if (character === "\r" || character === "\n") {
      if (character === "\r" && input[index + 1] === "\n") {
        index += 2;
      } else {
        index += 1;
      }

      fields.push(field);
      field = "";
      if (fields.some((value) => value.trim() !== "")) {
        records.push({ fields, line: rowLine });
      }
      fields = [];
      line += 1;
      rowLine = line;
      continue;
    }

    field += character;
    index += 1;
  }

  if (inQuotes) {
    throw new Error("CSV file contains an unterminated quoted field");
  }

  if (field.length > 0 || fields.length > 0) {
    fields.push(field);
    if (fields.some((value) => value.trim() !== "")) {
      records.push({ fields, line: rowLine });
    }
  }

  return records;
}

export function parseCertificateImportCsv(csvText) {
  const records = readCsvRecords(csvText);
  if (records.length === 0) {
    throw new Error("CSV file is empty");
  }

  const headerRecord = records[0];
  const headerEntries = [];
  const seenHeaders = new Set();

  for (let index = 0; index < headerRecord.fields.length; index += 1) {
    const normalizedHeader = headerRecord.fields[index].trim();
    if (!normalizedHeader) {
      continue;
    }

    const canonicalHeader = CSV_COLUMN_LOOKUP.get(normalizedHeader.toLowerCase());
    if (!canonicalHeader) {
      throw new Error(
        `Unknown CSV column "${normalizedHeader}". Expected columns: ${CSV_COLUMNS.join(", ")}`
      );
    }

    if (seenHeaders.has(canonicalHeader)) {
      throw new Error(`Duplicate CSV column "${canonicalHeader}"`);
    }

    seenHeaders.add(canonicalHeader);
    headerEntries.push({ column: canonicalHeader, index });
  }

  const missingColumns = REQUIRED_CSV_COLUMNS.filter((column) => !seenHeaders.has(column));
  if (missingColumns.length > 0) {
    throw new Error(`Missing required CSV column(s): ${missingColumns.join(", ")}`);
  }

  const rows = [];

  for (const record of records.slice(1)) {
    const row = {
      rowNumber: record.line,
      parseError: null,
    };

    for (const headerEntry of headerEntries) {
      row[headerEntry.column] = record.fields[headerEntry.index] ?? "";
    }

    if (record.fields.length > headerRecord.fields.length) {
      const extraFields = record.fields.slice(headerRecord.fields.length);
      if (extraFields.some((value) => value.trim() !== "")) {
        row.parseError = "Row has more values than the CSV header";
      }
    }

    rows.push(row);
  }

  return rows;
}

function validateImportSettings(settings) {
  if (!settings) {
    throw new Error("Institute certificate settings are not configured");
  }

  const registrationNo = normalizeUpperText(settings.registrationNo);
  const certificatePrefix = normalizeUpperText(settings.certificatePrefix);

  if (
    !registrationNo ||
    !REGISTRATION_NO_PATTERN.test(registrationNo) ||
    !certificatePrefix ||
    !CERTIFICATE_PREFIX_PATTERN.test(certificatePrefix)
  ) {
    throw new Error("Institute certificate settings are incomplete or invalid");
  }
}

function buildCourseLookup(courses) {
  const lookup = new Map();

  for (const course of Array.isArray(courses) ? courses : []) {
    if (!course || course._id === undefined || course._id === null) {
      continue;
    }

    const keys = new Set();
    for (const value of [course.code, course.name, course.displayName]) {
      const key = normalizeIdentityKey(value);
      if (key) {
        keys.add(key);
      }
    }

    for (const key of keys) {
      const bucket = lookup.get(key) ?? new Map();
      bucket.set(toIdString(course._id), course);
      lookup.set(key, bucket);
    }
  }

  return lookup;
}

function getStudentIdentityKey(student) {
  const normalizedFullName = normalizeText(student?.normalizedFullName ?? student?.fullName ?? "");
  const normalizedFatherName = normalizeText(
    student?.normalizedFatherName ?? student?.fatherName ?? ""
  );

  if (!normalizedFullName || !normalizedFatherName) {
    return null;
  }

  return `${normalizedFullName}\u0000${normalizedFatherName}`;
}

function buildStudentLookup(students) {
  const lookup = new Map();

  for (const student of Array.isArray(students) ? students : []) {
    const identityKey = getStudentIdentityKey(student);
    if (!identityKey) {
      continue;
    }

    const bucket = lookup.get(identityKey) ?? new Map();
    bucket.set(toIdString(student._id) || identityKey, student);
    lookup.set(identityKey, bucket);
  }

  return lookup;
}

function buildExistingCertificateKeys(certificates) {
  const keys = new Set();

  for (const certificate of Array.isArray(certificates) ? certificates : []) {
    if (!certificate) {
      continue;
    }

    const studentId = toIdString(certificate.studentId);
    const courseId = toIdString(certificate.courseId);
    const startDateKey = toDateKey(certificate.courseStartDate);

    if (studentId && courseId && startDateKey) {
      keys.add(`existing:${studentId}|${courseId}|${startDateKey}`);
    }
  }

  return keys;
}

function parseDateField(value, fieldName, { required = false, reasons }) {
  const rawValue = String(value ?? "").trim();

  if (!rawValue) {
    if (required) {
      reasons.push(`${fieldName}: Date is required`);
    }
    return null;
  }

  const parsed = dateOnlySchema.safeParse(rawValue);
  if (!parsed.success) {
    reasons.push(`${fieldName}: Date must be in YYYY-MM-DD format`);
    return null;
  }

  return parsed.data;
}

function resolveDurationMonths(rawValue, course, reasons) {
  const rawDuration = String(rawValue ?? "").trim();

  if (rawDuration) {
    if (!/^\d+$/.test(rawDuration)) {
      reasons.push("durationMonths: Duration must be a whole number of months");
      return null;
    }

    const durationMonths = Number(rawDuration);
    if (
      durationMonths < COURSE_DURATION_LIMITS.MIN_MONTHS ||
      durationMonths > COURSE_DURATION_LIMITS.MAX_MONTHS
    ) {
      reasons.push(
        `durationMonths: Duration must be between ${COURSE_DURATION_LIMITS.MIN_MONTHS} and ${COURSE_DURATION_LIMITS.MAX_MONTHS} months`
      );
      return null;
    }

    return durationMonths;
  }

  if (!Number.isInteger(course?.durationMonths)) {
    reasons.push("durationMonths: Course duration is not configured");
    return null;
  }

  return course.durationMonths;
}

function resolveSkills(rawValue, course, reasons) {
  const rawSkills = String(rawValue ?? "").trim();
  const skills = rawSkills
    ? normalizeUniqueStringList(rawSkills.split(/[|;,\r\n]+/))
    : normalizeUniqueStringList(course?.skills);

  if (skills.length < SKILLS_LIMITS.MIN) {
    reasons.push("skills: At least one valid skill is required");
    return null;
  }

  if (skills.length > SKILLS_LIMITS.MAX) {
    reasons.push(`skills: Skills cannot exceed ${SKILLS_LIMITS.MAX} items`);
    return null;
  }

  if (skills.some((skill) => skill.length > SKILLS_LIMITS.MAX_LENGTH)) {
    reasons.push(`skills: Each skill must be ${SKILLS_LIMITS.MAX_LENGTH} characters or fewer`);
    return null;
  }

  return skills;
}

export function buildCertificateImportPlan({
  rows = [],
  students = [],
  courses = [],
  existingCertificates = [],
} = {}) {
  const courseLookup = buildCourseLookup(courses);
  const studentLookup = buildStudentLookup(students);
  const existingCertificateKeys = buildExistingCertificateKeys(existingCertificates);
  const seenCertificateKeys = new Set();
  const pendingStudentMap = new Map();
  const validRows = [];
  const invalidRows = [];
  const duplicateRows = [];
  const alreadyImportedRows = [];
  const inputRows = Array.isArray(rows) ? rows : [];

  for (let index = 0; index < inputRows.length; index += 1) {
    const row = inputRows[index] ?? {};
    const rowNumber = Number.isInteger(row.rowNumber) ? row.rowNumber : index + 2;
    const reasons = [];

    if (row.parseError) {
      invalidRows.push({
        rowNumber,
        fullName: row.fullName ?? "",
        fatherName: row.fatherName ?? "",
        courseName: row.courseName ?? "",
        reasons: [row.parseError],
      });
      continue;
    }

    const studentResult = createStudentSchema.safeParse({
      fullName: row.fullName ?? "",
      fatherName: row.fatherName ?? "",
    });

    if (!studentResult.success) {
      for (const issue of studentResult.error.issues) {
        reasons.push(`${issue.path.join(".") || "student"}: ${issue.message}`);
      }
    }

    const courseName = normalizeDisplayText(row.courseName ?? "");
    let course = null;

    if (!courseName) {
      reasons.push("courseName: Course name is required");
    } else {
      const courseBucket = courseLookup.get(normalizeIdentityKey(courseName));
      if (!courseBucket || courseBucket.size === 0) {
        reasons.push(`courseName: Course not found in course master (${courseName})`);
      } else if (courseBucket.size > 1) {
        reasons.push(`courseName: Course match is ambiguous (${courseName})`);
      } else {
        course = Array.from(courseBucket.values())[0];
      }
    }

    const courseStartDate = parseDateField(row.courseStartDate, "courseStartDate", {
      required: true,
      reasons,
    });

    let durationMonths = null;
    let skills = null;
    let courseNameSnapshot = "";

    if (course) {
      const courseCode = normalizeUpperText(course.code);
      if (!COURSE_CODE_PATTERN.test(courseCode)) {
        reasons.push("courseName: Matched course has an invalid course code");
      }

      courseNameSnapshot = normalizeDisplayText(course.displayName || course.name);
      if (!courseNameSnapshot) {
        reasons.push("courseName: Matched course has no display name");
      }

      durationMonths = resolveDurationMonths(row.durationMonths, course, reasons);
      skills = resolveSkills(row.skills, course, reasons);
    }

    const providedEndDate = parseDateField(row.courseEndDate, "courseEndDate", {
      required: false,
      reasons,
    });
    let courseEndDate = providedEndDate;

    if (providedEndDate && courseStartDate) {
      if (providedEndDate.getTime() <= courseStartDate.getTime()) {
        reasons.push("courseEndDate: Course end date must be after course start date");
        courseEndDate = null;
      }
    } else if (!providedEndDate && courseStartDate && durationMonths) {
      courseEndDate = calculateCourseEndDate({
        courseStartDate,
        durationMonths,
      });
    }

    const providedIssueDate = parseDateField(row.issueDate, "issueDate", {
      required: false,
      reasons,
    });
    let issueDate = providedIssueDate;

    if (providedIssueDate && courseEndDate) {
      if (providedIssueDate.getTime() < courseEndDate.getTime()) {
        reasons.push("issueDate: Issue date cannot be before the course end date");
        issueDate = null;
      }
    } else if (!providedIssueDate && courseEndDate) {
      issueDate = new Date(courseEndDate.getTime());
    }

    const rawGrade = normalizeUpperText(row.grade ?? "");
    let grade = DEFAULT_CERTIFICATE_GRADE;
    if (rawGrade) {
      if (!GRADE_PATTERN.test(rawGrade)) {
        reasons.push("grade: Enter a valid grade");
        grade = null;
      } else {
        grade = rawGrade;
      }
    }

    let identityKey = null;
    let existingStudent = null;

    if (studentResult.success) {
      const normalizedFullName = normalizeText(studentResult.data.fullName);
      const normalizedFatherName = normalizeText(studentResult.data.fatherName);
      identityKey = `${normalizedFullName}\u0000${normalizedFatherName}`;

      const studentBucket = studentLookup.get(identityKey);
      if (studentBucket && studentBucket.size > 1) {
        reasons.push("student: Multiple certificate students match this name and father name");
      } else if (studentBucket && studentBucket.size === 1) {
        existingStudent = Array.from(studentBucket.values())[0];
      }
    }

    if (reasons.length > 0) {
      invalidRows.push({
        rowNumber,
        fullName: normalizeDisplayText(row.fullName ?? ""),
        fatherName: normalizeDisplayText(row.fatherName ?? ""),
        courseName,
        reasons,
      });
      continue;
    }

    const isNewStudent = !existingStudent;
    const studentRef = isNewStudent
      ? `new:${identityKey}`
      : `existing:${toIdString(existingStudent._id)}`;
    const courseId = toIdString(course._id);
    const startDateKey = toDateKey(courseStartDate);
    const certificateKey = `${studentRef}|${courseId}|${startDateKey}`;
    const studentFullName = isNewStudent
      ? studentResult.data.fullName
      : normalizeDisplayText(existingStudent.fullName);
    const studentFatherName = isNewStudent
      ? studentResult.data.fatherName
      : normalizeDisplayText(existingStudent.fatherName);

    if (existingCertificateKeys.has(certificateKey)) {
      alreadyImportedRows.push({
        rowNumber,
        fullName: studentFullName,
        fatherName: studentFatherName,
        courseName: courseNameSnapshot,
        courseStartDate: startDateKey,
      });
      continue;
    }

    if (seenCertificateKeys.has(certificateKey)) {
      duplicateRows.push({
        rowNumber,
        fullName: studentFullName,
        fatherName: studentFatherName,
        courseName: courseNameSnapshot,
        courseStartDate: startDateKey,
      });
      continue;
    }

    seenCertificateKeys.add(certificateKey);

    if (isNewStudent && !pendingStudentMap.has(identityKey)) {
      pendingStudentMap.set(identityKey, {
        identityKey,
        fullName: studentResult.data.fullName,
        fatherName: studentResult.data.fatherName,
        normalizedFullName: normalizeText(studentResult.data.fullName),
        normalizedFatherName: normalizeText(studentResult.data.fatherName),
      });
    }

    validRows.push({
      rowNumber,
      identityKey,
      isNewStudent,
      studentId: existingStudent ? toIdString(existingStudent._id) : null,
      fullName: studentFullName,
      fatherName: studentFatherName,
      courseId,
      courseCode: normalizeUpperText(course.code),
      courseNameSnapshot,
      durationMonthsSnapshot: durationMonths,
      skillsSnapshot: [...skills],
      grade,
      courseStartDate,
      courseEndDate,
      issueDate,
    });
  }

  return {
    totalRows: inputRows.length,
    validRows,
    invalidRows,
    duplicateRows,
    alreadyImportedRows,
    pendingStudents: Array.from(pendingStudentMap.values()).sort((left, right) =>
      left.fullName.localeCompare(right.fullName)
    ),
  };
}

function hasImportFailures(state) {
  return state.studentCreateFailures.length > 0 || state.certificateCreateFailures.length > 0;
}

class BulkImportRollbackSignal extends Error {
  constructor(state) {
    super("Bulk certificate import failed and was rolled back");
    this.name = "BulkImportRollbackSignal";
    this.state = state;
  }
}

async function executeCertificateImportPlan({
  plan,
  settings,
  apply,
  session,
  studentRepository,
  certificateRepository,
  numberService,
  tokenService,
  maxCreateAttempts,
}) {
  const sessionOptions = session ? { session } : {};
  const createdStudents = [];
  const createdStudentDocIds = [];
  const studentCreateFailures = [];
  const createdCertificates = [];
  const createdCertificateDocIds = [];
  const certificateCreateFailures = [];
  const createdStudentIds = new Map();

  if (!apply) {
    return {
      createdStudents,
      createdStudentDocIds,
      studentCreateFailures,
      createdCertificates,
      createdCertificateDocIds,
      certificateCreateFailures,
    };
  }

  for (const pendingStudent of plan.pendingStudents) {
    try {
      const created = await studentRepository.create(
        {
          fullName: pendingStudent.fullName,
          fatherName: pendingStudent.fatherName,
          normalizedFullName: pendingStudent.normalizedFullName,
          normalizedFatherName: pendingStudent.normalizedFatherName,
        },
        sessionOptions
      );
      const studentId = toIdString(created?._id ?? created?.id);
      if (!studentId) {
        throw new Error("Student creation did not return an identifier");
      }

      createdStudentIds.set(pendingStudent.identityKey, studentId);
      createdStudentDocIds.push(studentId);
      createdStudents.push({
        studentId,
        fullName: pendingStudent.fullName,
        fatherName: pendingStudent.fatherName,
      });
    } catch (error) {
      studentCreateFailures.push({
        fullName: pendingStudent.fullName,
        fatherName: pendingStudent.fatherName,
        message: sanitizeDatabaseError(error),
      });
    }
  }

  for (const row of plan.validRows) {
    let studentId = row.studentId;

    if (row.isNewStudent) {
      studentId = createdStudentIds.get(row.identityKey) ?? null;
      if (!studentId) {
        certificateCreateFailures.push({
          rowNumber: row.rowNumber,
          fullName: row.fullName,
          fatherName: row.fatherName,
          courseName: row.courseNameSnapshot,
          message: "Student record could not be created",
        });
        continue;
      }
    }

    const baseCertificateData = {
      studentId,
      courseId: row.courseId,
      registrationNo: normalizeUpperText(settings.registrationNo),
      fullNameSnapshot: row.fullName,
      fatherNameSnapshot: row.fatherName,
      courseNameSnapshot: row.courseNameSnapshot,
      durationMonthsSnapshot: row.durationMonthsSnapshot,
      skillsSnapshot: [...row.skillsSnapshot],
      grade: row.grade,
      courseStartDate: new Date(row.courseStartDate.getTime()),
      courseEndDate: new Date(row.courseEndDate.getTime()),
      issueDate: new Date(row.issueDate.getTime()),
      status: CERTIFICATE_STATUS.ISSUED,
    };

    let createdCertificate = null;
    let lastError = null;

    for (let attempt = 1; attempt <= maxCreateAttempts; attempt += 1) {
      let allocation = null;
      let created = false;

      try {
        allocation =
          typeof numberService.allocateCertificateNumber === "function"
            ? await numberService.allocateCertificateNumber(
                {
                  certificatePrefix: settings.certificatePrefix,
                  courseCode: row.courseCode,
                  issueDate: row.issueDate,
                },
                sessionOptions
              )
            : {
                certificateNo: await numberService.generateNextCertificateNumber({
                  certificatePrefix: settings.certificatePrefix,
                  courseCode: row.courseCode,
                  issueDate: row.issueDate,
                }),
              };
        const verifyToken = tokenService.generateToken();
        const createdDocument = await certificateRepository.createCertificate(
          {
            ...baseCertificateData,
            certificateNo: allocation.certificateNo,
            verifyToken,
          },
          sessionOptions
        );
        created = true;

        const certificateId = toIdString(createdDocument?._id ?? createdDocument?.id);
        if (certificateId) {
          createdCertificateDocIds.push(certificateId);
        }

        createdCertificate = {
          rowNumber: row.rowNumber,
          studentId,
          certificateNo: createdDocument?.certificateNo ?? allocation.certificateNo,
          fullName: row.fullName,
          courseName: row.courseNameSnapshot,
          issueDate: row.issueDate,
        };
        break;
      } catch (error) {
        if (!created && allocation && typeof numberService.releaseNumber === "function") {
          await numberService.releaseNumber(allocation, sessionOptions);
        }
        lastError = error;
        if (isDuplicateKeyError(error) && attempt < maxCreateAttempts) {
          continue;
        }
        break;
      }
    }

    if (createdCertificate) {
      createdCertificates.push(createdCertificate);
    } else {
      certificateCreateFailures.push({
        rowNumber: row.rowNumber,
        fullName: row.fullName,
        fatherName: row.fatherName,
        courseName: row.courseNameSnapshot,
        message: sanitizeDatabaseError(lastError),
      });
    }
  }

  return {
    createdStudents,
    createdStudentDocIds,
    studentCreateFailures,
    createdCertificates,
    createdCertificateDocIds,
    certificateCreateFailures,
  };
}

async function rollbackWithoutSession(state, { studentRepository, certificateRepository }) {
  for (const certificateId of [...state.createdCertificateDocIds].reverse()) {
    if (typeof certificateRepository.deleteById === "function") {
      try {
        await certificateRepository.deleteById(certificateId);
      } catch {
        // Best-effort rollback for non-transactional test/driver environments.
      }
    }
  }
  for (const studentId of [...state.createdStudentDocIds].reverse()) {
    if (typeof studentRepository.deleteById === "function") {
      try {
        await studentRepository.deleteById(studentId);
      } catch {
        // Best-effort rollback for non-transactional test/driver environments.
      }
    }
  }
}

export async function runCertificateImport({
  csvText,
  rows,
  apply = false,
  connectDb = connectToDatabase,
  disconnectDb = disconnectFromDatabase,
  studentRepository = createStudentRepository(),
  courseRepository = createCourseRepository(),
  settingsRepository = createInstituteSettingsRepository(),
  certificateRepository = createCertificateRepository(),
  numberService = createCertificateNumberService(),
  tokenService = createCertificateTokenService(),
  maxCreateAttempts = 3,
} = {}) {
  if (!Number.isInteger(maxCreateAttempts) || maxCreateAttempts < 1) {
    throw new TypeError("maxCreateAttempts must be a positive whole number");
  }

  const importRows =
    rows !== undefined ? (Array.isArray(rows) ? rows : []) : parseCertificateImportCsv(csvText);

  const connection = await connectDb();
  const startSession =
    typeof connection?.startSession === "function"
      ? connection.startSession.bind(connection)
      : typeof connection?.connection?.startSession === "function"
        ? connection.connection.startSession.bind(connection.connection)
        : null;
  let session = null;
  let result;
  let primaryError;

  try {
    const [students, courses, existingCertificates, settings] = await Promise.all([
      studentRepository.findAll(),
      courseRepository.findAll(),
      certificateRepository.findAll(),
      settingsRepository.findByKey(INSTITUTE_SETTINGS_KEY),
    ]);

    validateImportSettings(settings);

    const plan = buildCertificateImportPlan({
      rows: importRows,
      students,
      courses,
      existingCertificates,
    });

    let state = {
      createdStudents: [],
      createdStudentDocIds: [],
      studentCreateFailures: [],
      createdCertificates: [],
      createdCertificateDocIds: [],
      certificateCreateFailures: [],
    };
    let rolledBack = false;

    if (apply) {
      if (startSession) {
        session = await startSession();
        try {
          await session.withTransaction(async () => {
            const transactionState = await executeCertificateImportPlan({
              plan,
              settings,
              apply: true,
              session,
              studentRepository,
              certificateRepository,
              numberService,
              tokenService,
              maxCreateAttempts,
            });

            if (hasImportFailures(transactionState)) {
              throw new BulkImportRollbackSignal(transactionState);
            }

            state = transactionState;
          });
        } catch (error) {
          if (error instanceof BulkImportRollbackSignal) {
            state = error.state;
            rolledBack = true;
          } else {
            throw error;
          }
        }
      } else {
        state = await executeCertificateImportPlan({
          plan,
          settings,
          apply: true,
          session: null,
          studentRepository,
          certificateRepository,
          numberService,
          tokenService,
          maxCreateAttempts,
        });

        if (hasImportFailures(state)) {
          await rollbackWithoutSession(state, { studentRepository, certificateRepository });
          rolledBack = true;
        }
      }
    }

    if (rolledBack) {
      state = {
        ...state,
        createdStudents: [],
        createdStudentDocIds: [],
        createdCertificates: [],
        createdCertificateDocIds: [],
      };
    }

    result = {
      applied: Boolean(apply) && !rolledBack,
      requestedApply: Boolean(apply),
      rolledBack,
      transactional: Boolean(startSession),
      totalRows: plan.totalRows,
      validRows: plan.validRows.length,
      invalidRows: plan.invalidRows,
      duplicateRows: plan.duplicateRows,
      alreadyImportedRows: plan.alreadyImportedRows,
      pendingStudents: plan.pendingStudents,
      createdStudents: state.createdStudents,
      studentCreateFailures: state.studentCreateFailures,
      createdCertificates: state.createdCertificates,
      certificateCreateFailures: state.certificateCreateFailures,
    };
  } catch (error) {
    primaryError = error;
  } finally {
    if (session) {
      try {
        await session.endSession();
      } catch (error) {
        if (!primaryError) {
          primaryError = error;
        }
      }
    }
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
