import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildCertificateImportPlan,
  parseCertificateImportCsv,
  runCertificateImport,
} from "../services/certificate-bulk-import.service.js";

const STUDENT_ID = "a".repeat(24);
const SECOND_STUDENT_ID = "d".repeat(24);
const COURSE_ID = "b".repeat(24);

const SETTINGS = Object.freeze({
  key: "institute",
  registrationNo: "DL08/0036825",
  certificatePrefix: "JA",
});

const COURSES = Object.freeze([
  {
    _id: COURSE_ID,
    name: "ADVANCED EXCEL",
    displayName: "Advanced Excel",
    code: "AEX",
    durationMonths: 3,
    skills: ["Excel Basics", "Pivot Tables"],
  },
]);

const STUDENTS = Object.freeze([
  {
    _id: STUDENT_ID,
    fullName: "Saqib Tauqueer",
    fatherName: "Mohammad Tauqueer",
    normalizedFullName: "saqib tauqueer",
    normalizedFatherName: "mohammad tauqueer",
  },
]);

const CSV_TEXT = [
  "\uFEFFfullName,fatherName,courseName,skills,durationMonths,courseStartDate,courseEndDate,issueDate,grade",
  "Saqib Tauqueer,Mohammad Tauqueer,Advanced Excel,,,2026-06-10,,,",
  '"New Student","New Father","AEX","Custom Skill | Second Skill",4,2026-01-31,,,a+',
].join("\r\n");

function createImportHarness({
  students = STUDENTS,
  courses = COURSES,
  existingCertificates = [],
  settings = SETTINGS,
  createStudentImpl,
  createCertificateImpl,
} = {}) {
  const state = {
    connectCalls: 0,
    disconnectCalls: 0,
    studentCreates: [],
    certificateCreates: [],
    deletedStudents: [],
    deletedCertificates: [],
    numberCalls: [],
    tokenCalls: 0,
  };

  const studentRepository = {
    async findAll() {
      return students;
    },
    async create(data) {
      state.studentCreates.push(data);
      if (createStudentImpl) {
        return createStudentImpl(data, state.studentCreates.length);
      }
      return { _id: `created-student-${state.studentCreates.length}`, ...data };
    },
    async deleteById(id) {
      state.deletedStudents.push(id);
      return { _id: id };
    },
  };

  const courseRepository = {
    async findAll() {
      return courses;
    },
  };

  const certificateRepository = {
    async findAll() {
      return existingCertificates;
    },
    async createCertificate(data) {
      state.certificateCreates.push(data);
      if (createCertificateImpl) {
        return createCertificateImpl(data, state.certificateCreates.length);
      }
      return { _id: `created-certificate-${state.certificateCreates.length}`, ...data };
    },
    async deleteById(id) {
      state.deletedCertificates.push(id);
      return { _id: id };
    },
  };

  const settingsRepository = {
    async findByKey() {
      return settings;
    },
  };

  const numberService = {
    async generateNextCertificateNumber(input) {
      state.numberCalls.push(input);
      const sequence = String(state.numberCalls.length).padStart(6, "0");
      return `JAAEX/26${sequence}`;
    },
  };

  const tokenService = {
    generateToken() {
      state.tokenCalls += 1;
      return `token-${state.tokenCalls}-${"x".repeat(32)}`;
    },
  };

  return {
    state,
    options: {
      studentRepository,
      courseRepository,
      certificateRepository,
      settingsRepository,
      numberService,
      tokenService,
      connectDb: async () => {
        state.connectCalls += 1;
      },
      disconnectDb: async () => {
        state.disconnectCalls += 1;
      },
    },
  };
}

describe("certificate bulk import CSV parsing", () => {
  it("parses quoted values, BOM, CRLF rows, and header names", () => {
    const rows = parseCertificateImportCsv(CSV_TEXT);

    assert.equal(rows.length, 2);
    assert.equal(rows[0].rowNumber, 2);
    assert.equal(rows[0].fullName, "Saqib Tauqueer");
    assert.equal(rows[0].courseName, "Advanced Excel");
    assert.equal(rows[1].rowNumber, 3);
    assert.equal(rows[1].fullName, "New Student");
    assert.equal(rows[1].skills, "Custom Skill | Second Skill");
    assert.equal(rows[1].grade, "a+");
  });

  it("rejects missing required headers, unknown headers, and unterminated quotes", () => {
    assert.throws(
      () => parseCertificateImportCsv("fullName,fatherName,courseName\nA,B,C"),
      /Missing required CSV column/
    );
    assert.throws(
      () =>
        parseCertificateImportCsv(
          "fullName,fatherName,courseName,courseStartDate,phone\nA,B,C,2026-01-01,999"
        ),
      /Unknown CSV column "phone"/
    );
    assert.throws(
      () =>
        parseCertificateImportCsv(
          'fullName,fatherName,courseName,courseStartDate\n"A,B,C,2026-01-01'
        ),
      /unterminated quoted field/
    );
  });
});

describe("certificate bulk import planning", () => {
  it("applies defaults and overrides for matched and new students", () => {
    const plan = buildCertificateImportPlan({
      rows: parseCertificateImportCsv(CSV_TEXT),
      students: STUDENTS,
      courses: COURSES,
      existingCertificates: [],
    });

    assert.equal(plan.totalRows, 2);
    assert.equal(plan.validRows.length, 2);
    assert.equal(plan.invalidRows.length, 0);
    assert.equal(plan.duplicateRows.length, 0);
    assert.equal(plan.alreadyImportedRows.length, 0);
    assert.equal(plan.pendingStudents.length, 1);
    assert.equal(plan.pendingStudents[0].fullName, "New Student");
    assert.equal(plan.pendingStudents[0].fatherName, "New Father");

    const firstRow = plan.validRows[0];
    assert.equal(firstRow.isNewStudent, false);
    assert.equal(firstRow.studentId, STUDENT_ID);
    assert.equal(firstRow.courseId, COURSE_ID);
    assert.equal(firstRow.durationMonthsSnapshot, 3);
    assert.deepEqual(firstRow.skillsSnapshot, ["Excel Basics", "Pivot Tables"]);
    assert.equal(firstRow.grade, "S");
    assert.equal(firstRow.courseStartDate.toISOString(), "2026-06-10T00:00:00.000Z");
    assert.equal(firstRow.courseEndDate.toISOString(), "2026-09-10T00:00:00.000Z");
    assert.equal(firstRow.issueDate.toISOString(), "2026-09-10T00:00:00.000Z");

    const secondRow = plan.validRows[1];
    assert.equal(secondRow.isNewStudent, true);
    assert.equal(secondRow.studentId, null);
    assert.equal(secondRow.durationMonthsSnapshot, 4);
    assert.deepEqual(secondRow.skillsSnapshot, ["Custom Skill", "Second Skill"]);
    assert.equal(secondRow.grade, "A+");
    assert.equal(secondRow.courseEndDate.toISOString(), "2026-05-31T00:00:00.000Z");
    assert.equal(secondRow.issueDate.toISOString(), "2026-05-31T00:00:00.000Z");
  });

  it("skips already imported certificates, duplicates, and invalid rows", () => {
    const header =
      "fullName,fatherName,courseName,skills,durationMonths,courseStartDate,courseEndDate,issueDate,grade";
    const csvText = [
      header,
      "Saqib Tauqueer,Mohammad Tauqueer,Advanced Excel,,,2026-06-10,,,",
      "Saqib Tauqueer,Mohammad Tauqueer,Advanced Excel,,,2026-06-11,,,",
      "Saqib Tauqueer,Mohammad Tauqueer,Advanced Excel,,,2026-06-11,,,",
      "Saqib Tauqueer,,Advanced Excel,,,2026-06-10,,,",
      "Saqib Tauqueer,Mohammad Tauqueer,Missing Course,,,2026-06-10,,,",
      "Saqib Tauqueer,Mohammad Tauqueer,Advanced Excel,,,2026-06-10,2026-05-01,,",
      "Saqib Tauqueer,Mohammad Tauqueer,Advanced Excel,,,,,,",
      "Saqib Tauqueer,Mohammad Tauqueer,Advanced Excel,,,2026-06-10,,2026-08-01,",
    ].join("\n");

    const plan = buildCertificateImportPlan({
      rows: parseCertificateImportCsv(csvText),
      students: STUDENTS,
      courses: COURSES,
      existingCertificates: [
        {
          studentId: STUDENT_ID,
          courseId: COURSE_ID,
          courseStartDate: new Date("2026-06-10T00:00:00.000Z"),
        },
      ],
    });

    assert.equal(plan.totalRows, 8);
    assert.equal(plan.validRows.length, 1);
    assert.equal(plan.validRows[0].courseStartDate.toISOString(), "2026-06-11T00:00:00.000Z");
    assert.equal(plan.duplicateRows.length, 1);
    assert.equal(plan.duplicateRows[0].rowNumber, 4);
    assert.equal(plan.alreadyImportedRows.length, 1);
    assert.equal(plan.alreadyImportedRows[0].rowNumber, 2);
    assert.equal(plan.invalidRows.length, 5);

    const invalidReasons = plan.invalidRows.flatMap((row) => row.reasons).join(" | ");
    assert.match(invalidReasons, /fatherName: Father's name/);
    assert.match(invalidReasons, /Course not found in course master/);
    assert.match(invalidReasons, /Course end date must be after course start date/);
    assert.match(invalidReasons, /courseStartDate: Date is required/);
    assert.match(invalidReasons, /Issue date cannot be before the course end date/);
  });

  it("rejects ambiguous student matches instead of picking one", () => {
    const csvText = [
      "fullName,fatherName,courseName,courseStartDate",
      "Saqib Tauqueer,Mohammad Tauqueer,Advanced Excel,2026-06-10",
    ].join("\n");

    const plan = buildCertificateImportPlan({
      rows: parseCertificateImportCsv(csvText),
      students: [
        ...STUDENTS,
        {
          _id: SECOND_STUDENT_ID,
          fullName: "Saqib Tauqueer",
          fatherName: "Mohammad Tauqueer",
          normalizedFullName: "saqib tauqueer",
          normalizedFatherName: "mohammad tauqueer",
        },
      ],
      courses: COURSES,
    });

    assert.equal(plan.validRows.length, 0);
    assert.equal(plan.invalidRows.length, 1);
    assert.match(plan.invalidRows[0].reasons.join(" "), /Multiple certificate students match/);
  });

  it("accepts manual end date and issue date overrides for a single student", () => {
    const csvText = [
      "fullName,fatherName,courseName,courseStartDate,courseEndDate,issueDate,grade",
      "Saqib Tauqueer,Mohammad Tauqueer,AEX,2026-01-01,2026-08-01,2026-08-15,b",
    ].join("\n");

    const students = [
      {
        _id: STUDENT_ID,
        fullName: "Saqib Tauqueer",
        fatherName: "Mohammad Tauqueer",
        normalizedFullName: "saqib tauqueer",
        normalizedFatherName: "mohammad tauqueer",
      },
    ];
    const plan = buildCertificateImportPlan({
      rows: parseCertificateImportCsv(csvText),
      students,
      courses: COURSES,
    });

    assert.equal(plan.validRows.length, 1);
    assert.equal(plan.validRows[0].courseEndDate.toISOString(), "2026-08-01T00:00:00.000Z");
    assert.equal(plan.validRows[0].issueDate.toISOString(), "2026-08-15T00:00:00.000Z");
    assert.equal(plan.validRows[0].grade, "B");
  });
});

describe("certificate bulk import service", () => {
  it("runs as a read-only dry run with no student, certificate, or counter writes", async () => {
    const { state, options } = createImportHarness();

    const result = await runCertificateImport({
      csvText: CSV_TEXT,
      apply: false,
      ...options,
    });

    assert.equal(state.connectCalls, 1);
    assert.equal(state.disconnectCalls, 1);
    assert.equal(state.studentCreates.length, 0);
    assert.equal(state.certificateCreates.length, 0);
    assert.equal(state.numberCalls.length, 0);
    assert.equal(state.tokenCalls, 0);

    assert.equal(result.applied, false);
    assert.equal(result.validRows, 2);
    assert.equal(result.pendingStudents.length, 1);
    assert.equal(result.createdStudents.length, 0);
    assert.equal(result.createdCertificates.length, 0);
    assert.deepEqual(result.certificateCreateFailures, []);
  });

  it("creates missing students and issued certificates with snapshots and generated identifiers", async () => {
    const { state, options } = createImportHarness();

    const result = await runCertificateImport({
      csvText: CSV_TEXT,
      apply: true,
      ...options,
    });

    assert.equal(state.studentCreates.length, 1);
    assert.equal(state.studentCreates[0].fullName, "New Student");
    assert.equal(state.studentCreates[0].fatherName, "New Father");
    assert.equal(state.certificateCreates.length, 2);
    assert.equal(state.numberCalls.length, 2);
    assert.equal(state.tokenCalls, 2);

    assert.equal(result.createdStudents.length, 1);
    assert.equal(result.studentCreateFailures.length, 0);
    assert.equal(result.createdCertificates.length, 2);
    assert.deepEqual(result.certificateCreateFailures, []);

    const firstCertificate = state.certificateCreates[0];
    assert.equal(firstCertificate.studentId, STUDENT_ID);
    assert.equal(firstCertificate.courseId, COURSE_ID);
    assert.equal(firstCertificate.registrationNo, "DL08/0036825");
    assert.equal(firstCertificate.fullNameSnapshot, "Saqib Tauqueer");
    assert.equal(firstCertificate.fatherNameSnapshot, "Mohammad Tauqueer");
    assert.equal(firstCertificate.courseNameSnapshot, "Advanced Excel");
    assert.equal(firstCertificate.durationMonthsSnapshot, 3);
    assert.deepEqual(firstCertificate.skillsSnapshot, ["Excel Basics", "Pivot Tables"]);
    assert.equal(firstCertificate.grade, "S");
    assert.equal(firstCertificate.courseStartDate.toISOString(), "2026-06-10T00:00:00.000Z");
    assert.equal(firstCertificate.courseEndDate.toISOString(), "2026-09-10T00:00:00.000Z");
    assert.equal(firstCertificate.issueDate.toISOString(), "2026-09-10T00:00:00.000Z");
    assert.equal(firstCertificate.status, "issued");
    assert.equal(firstCertificate.certificateNo, "JAAEX/26000001");
    assert.equal(firstCertificate.verifyToken, `token-1-${"x".repeat(32)}`);

    const secondCertificate = state.certificateCreates[1];
    assert.equal(secondCertificate.studentId, "created-student-1");
    assert.equal(secondCertificate.grade, "A+");
    assert.equal(secondCertificate.durationMonthsSnapshot, 4);
    assert.deepEqual(secondCertificate.skillsSnapshot, ["Custom Skill", "Second Skill"]);
    assert.equal(secondCertificate.courseEndDate.toISOString(), "2026-05-31T00:00:00.000Z");
    assert.equal(secondCertificate.issueDate.toISOString(), "2026-05-31T00:00:00.000Z");
    assert.equal(secondCertificate.certificateNo, "JAAEX/26000002");
  });

  it("retries certificate creation after a duplicate key error", async () => {
    const { state, options } = createImportHarness({
      createCertificateImpl(data, attempt) {
        if (attempt === 1) {
          const error = new Error("duplicate token");
          error.code = 11000;
          throw error;
        }
        return { _id: "created-certificate", ...data };
      },
    });

    const csvText = [
      "fullName,fatherName,courseName,courseStartDate",
      "Saqib Tauqueer,Mohammad Tauqueer,Advanced Excel,2026-06-10",
    ].join("\n");

    const result = await runCertificateImport({
      csvText,
      apply: true,
      ...options,
    });

    assert.equal(result.createdCertificates.length, 1);
    assert.deepEqual(result.certificateCreateFailures, []);
    assert.equal(state.numberCalls.length, 2);
    assert.equal(state.tokenCalls, 2);
    assert.equal(state.certificateCreates[1].grade, "S");
    assert.equal(state.certificateCreates[1].issueDate.toISOString(), "2026-09-10T00:00:00.000Z");
  });

  it("rolls back the whole import when a new student cannot be created", async () => {
    const { state, options } = createImportHarness({
      createStudentImpl() {
        throw new Error("student write failed");
      },
    });

    const result = await runCertificateImport({
      csvText: CSV_TEXT,
      apply: true,
      ...options,
    });

    assert.equal(state.certificateCreates.length, 1);
    assert.deepEqual(state.deletedCertificates, ["created-certificate-1"]);
    assert.equal(state.deletedStudents.length, 0);
    assert.equal(result.rolledBack, true);
    assert.equal(result.applied, false);
    assert.equal(result.createdStudents.length, 0);
    assert.equal(result.studentCreateFailures.length, 1);
    assert.match(result.studentCreateFailures[0].message, /student write failed/);
    assert.equal(result.createdCertificates.length, 0);
    assert.equal(result.certificateCreateFailures.length, 1);
    assert.equal(result.certificateCreateFailures[0].fullName, "New Student");
  });

  it("fails fast when institute settings are not configured", async () => {
    const { state, options } = createImportHarness({ settings: null });

    await assert.rejects(
      () => runCertificateImport({ csvText: CSV_TEXT, apply: false, ...options }),
      /Institute certificate settings are not configured/
    );
    assert.equal(state.connectCalls, 1);
    assert.equal(state.disconnectCalls, 1);
  });
});
