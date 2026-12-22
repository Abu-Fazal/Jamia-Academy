import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AppError } from "../../../shared/errors/app-error.js";
import { createCourseService } from "../services/course.service.js";
import { createSettingsService } from "../services/settings.service.js";
import { createStudentService } from "../services/student.service.js";

const COURSE_ID = "b".repeat(24);
const STUDENT_ID = "a".repeat(24);

function assertAppError(operation, expected) {
  return operation().then(
    () => assert.fail("Expected operation to reject"),
    (error) => {
      assert.ok(error instanceof AppError, `Expected AppError, got ${error?.name}`);
      assert.equal(error.code, expected.code);
      assert.equal(error.statusCode, expected.statusCode);
      return error;
    }
  );
}

const COURSE_DOC = {
  _id: COURSE_ID,
  name: "ADVANCED EXCEL",
  displayName: "Advanced Excel",
  code: "AEX",
  durationMonths: 3,
  skills: ["Pivot Tables", "Data Cleaning"],
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-02T00:00:00.000Z"),
};

function createCourseHarness({
  repository = {},
  certificateRepository = {},
  auditService = {},
  connectDb = async () => {},
} = {}) {
  const calls = { connect: 0, auditEvents: [] };
  const service = createCourseService({
    connectDb: async () => {
      calls.connect += 1;
      await connectDb();
    },
    certificateRepository: {
      async countByCourseId() {
        return 0;
      },
      ...certificateRepository,
    },
    auditService: {
      async record(event) {
        calls.auditEvents.push(event);
      },
      ...auditService,
    },
    repository: {
      async findAll() {
        return [COURSE_DOC];
      },
      async findById() {
        return COURSE_DOC;
      },
      async create(data) {
        return { _id: COURSE_ID, ...data };
      },
      async updateById(_id, data) {
        return { ...COURSE_DOC, ...data };
      },
      async deleteById() {
        return COURSE_DOC;
      },
      ...repository,
    },
  });
  return { service, calls };
}

describe("course service", () => {
  it("lists, reads, creates, updates, and deletes courses with safe DTOs", async () => {
    const { service, calls } = createCourseHarness();

    const result = await service.listCourses();
    assert.equal(calls.connect, 1);
    assert.deepEqual(result, {
      courses: [
        {
          id: COURSE_ID,
          name: "ADVANCED EXCEL",
          displayName: "Advanced Excel",
          code: "AEX",
          durationMonths: 3,
          skills: ["Pivot Tables", "Data Cleaning"],
          createdAt: COURSE_DOC.createdAt,
          updatedAt: COURSE_DOC.updatedAt,
        },
      ],
      pagination: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    assert.equal((await service.getCourse(COURSE_ID)).id, COURSE_ID);

    const created = await service.createCourse({
      name: "TALLY PRIME",
      code: "TALLY",
      durationMonths: 4,
      skills: ["GST"],
    });
    assert.equal(created.id, COURSE_ID);
    assert.equal(created.code, "TALLY");

    const updated = await service.updateCourse(COURSE_ID, {
      name: "ADVANCED EXCEL PRO",
      durationMonths: 6,
    });
    assert.equal(updated.name, "ADVANCED EXCEL PRO");
    assert.equal(updated.displayName, "ADVANCED EXCEL PRO");
    assert.equal(updated.durationMonths, 6);

    assert.deepEqual(await service.deleteCourse(COURSE_ID), { id: COURSE_ID });
    assert.deepEqual(
      calls.auditEvents.map((event) => event.action),
      ["course.created", "course.updated", "course.deleted"]
    );
  });

  it("blocks deleting a course that still has issued or revoked certificates", async () => {
    let deleteCalled = false;
    const { service, calls } = createCourseHarness({
      certificateRepository: {
        async countByCourseId() {
          return 2;
        },
      },
      repository: {
        async deleteById() {
          deleteCalled = true;
          return COURSE_DOC;
        },
      },
    });

    await assertAppError(() => service.deleteCourse(COURSE_ID), {
      code: "COURSE_HAS_CERTIFICATES",
      statusCode: 409,
    });
    assert.equal(deleteCalled, false);
    assert.equal(calls.auditEvents.length, 0);
  });

  it("maps duplicate-key conflicts, validation errors, and missing records", async () => {
    const duplicate = new Error("duplicate key");
    duplicate.code = 11000;
    const { service: duplicateService } = createCourseHarness({
      repository: {
        async create() {
          throw duplicate;
        },
      },
    });
    await assertAppError(() => duplicateService.createCourse({}), {
      code: "COURSE_CONFLICT",
      statusCode: 409,
    });

    const validationError = new Error("invalid course");
    validationError.name = "ValidationError";
    const { service: validationService } = createCourseHarness({
      repository: {
        async findAll() {
          throw validationError;
        },
      },
    });
    await assertAppError(() => validationService.listCourses(), {
      code: "INVALID_COURSE_DATA",
      statusCode: 400,
    });

    const castError = new Error("cast failed");
    castError.name = "CastError";
    const { service: castService } = createCourseHarness({
      repository: {
        async findById() {
          throw castError;
        },
      },
    });
    await assertAppError(() => castService.getCourse(COURSE_ID), {
      code: "INVALID_COURSE_ID",
      statusCode: 400,
    });

    const { service: missingService } = createCourseHarness({
      repository: {
        async findById() {
          return null;
        },
        async updateById() {
          return null;
        },
        async deleteById() {
          return null;
        },
      },
    });
    await assertAppError(() => missingService.getCourse(COURSE_ID), {
      code: "COURSE_NOT_FOUND",
      statusCode: 404,
    });
    await assertAppError(() => missingService.updateCourse(COURSE_ID, { durationMonths: 6 }), {
      code: "COURSE_NOT_FOUND",
      statusCode: 404,
    });
    await assertAppError(() => missingService.deleteCourse(COURSE_ID), {
      code: "COURSE_NOT_FOUND",
      statusCode: 404,
    });
  });

  it("maps database connection failures to a safe 503 error", async () => {
    const { service } = createCourseHarness({
      connectDb: async () => {
        throw new Error("mongodb://secret@host failed");
      },
    });
    await assertAppError(() => service.listCourses(), {
      code: "DB_UNAVAILABLE",
      statusCode: 503,
    });
  });
});

describe("student service", () => {
  function createStudentHarness({
    repository = {},
    certificateRepository = {},
  } = {}) {
    const state = { creates: [], updates: [], auditEvents: [] };
    const service = createStudentService({
      connectDb: async () => {},
      certificateRepository: {
        async countByStudentId() {
          return 0;
        },
        ...certificateRepository,
      },
      auditService: {
        async record(event) {
          state.auditEvents.push(event);
        },
      },
      repository: {
        async findAll() {
          return [{ _id: STUDENT_ID, fullName: "Saqib Tauqueer", fatherName: "Mohammad Tauqueer" }];
        },
        async findById() {
          return {
            _id: STUDENT_ID,
            fullName: "Saqib Tauqueer",
            fatherName: "Mohammad Tauqueer",
          };
        },
        async create(data) {
          state.creates.push(data);
          return { _id: STUDENT_ID, ...data };
        },
        async updateById(_id, data) {
          state.updates.push(data);
          return { _id: STUDENT_ID, ...data };
        },
        async deleteById() {
          return { _id: STUDENT_ID };
        },
        ...repository,
      },
    });
    return { service, state };
  }

  it("normalizes identity keys on create and merges fields on update", async () => {
    const { service, state } = createStudentHarness();

    const created = await service.createStudent({
      fullName: "Saqib Tauqueer",
      fatherName: "Mohammad Tauqueer",
    });
    assert.equal(created.id, STUDENT_ID);
    assert.deepEqual(state.creates[0], {
      fullName: "Saqib Tauqueer",
      fatherName: "Mohammad Tauqueer",
      normalizedFullName: "saqib tauqueer",
      normalizedFatherName: "mohammad tauqueer",
    });

    const updated = await service.updateStudent(STUDENT_ID, { fullName: "Saqib Ahmad" });
    assert.equal(updated.fullName, "Saqib Ahmad");
    assert.equal(updated.fatherName, "Mohammad Tauqueer");
    assert.deepEqual(state.updates[0], {
      fullName: "Saqib Ahmad",
      fatherName: "Mohammad Tauqueer",
      normalizedFullName: "saqib ahmad",
      normalizedFatherName: "mohammad tauqueer",
    });
  });

  it("lists students and returns 404 errors for missing records", async () => {
    const { service } = createStudentHarness();
    const result = await service.listStudents();
    assert.deepEqual(result.pagination, {
      page: 1,
      limit: 20,
      total: 1,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
    assert.equal(result.students.length, 1);
    assert.equal(result.students[0].normalizedFullName, undefined);
    assert.deepEqual(await service.deleteStudent(STUDENT_ID), { id: STUDENT_ID });

    const { service: missingService } = createStudentHarness({
      repository: {
        async findById() {
          return null;
        },
        async deleteById() {
          return null;
        },
      },
    });
    await assertAppError(() => missingService.getStudent(STUDENT_ID), {
      code: "STUDENT_NOT_FOUND",
      statusCode: 404,
    });
    await assertAppError(() => missingService.updateStudent(STUDENT_ID, { fullName: "New Name" }), {
      code: "STUDENT_NOT_FOUND",
      statusCode: 404,
    });
    await assertAppError(() => missingService.deleteStudent(STUDENT_ID), {
      code: "STUDENT_NOT_FOUND",
      statusCode: 404,
    });
  });

  it("blocks deleting a student that still has certificates and audits deletions", async () => {
    let deleteCalled = false;
    const { service, state } = createStudentHarness({
      certificateRepository: {
        async countByStudentId() {
          return 1;
        },
      },
      repository: {
        async deleteById() {
          deleteCalled = true;
          return { _id: STUDENT_ID };
        },
      },
    });

    await assertAppError(() => service.deleteStudent(STUDENT_ID), {
      code: "STUDENT_HAS_CERTIFICATES",
      statusCode: 409,
    });
    assert.equal(deleteCalled, false);
    assert.equal(state.auditEvents.length, 0);

    const { service: deletableService, state: deletableState } = createStudentHarness();
    await deletableService.createStudent({
      fullName: "Saqib Tauqueer",
      fatherName: "Mohammad Tauqueer",
    });
    await deletableService.deleteStudent(STUDENT_ID);
    assert.deepEqual(
      deletableState.auditEvents.map((event) => event.action),
      ["student.created", "student.deleted"]
    );
  });
});

describe("settings service", () => {
  function createSettingsHarness({ existing = null, repository = {} } = {}) {
    const state = { upserts: [], auditEvents: [] };
    const service = createSettingsService({
      connectDb: async () => {},
      auditService: {
        async record(event) {
          state.auditEvents.push(event);
        },
      },
      repository: {
        async findByKey() {
          return existing;
        },
        async upsertByKey(key, data) {
          state.upserts.push({ key, data });
          return { key, ...data };
        },
        ...repository,
      },
    });
    return { service, state };
  }

  it("returns 404 when settings are not configured", async () => {
    const { service } = createSettingsHarness();
    await assertAppError(() => service.getSettings(), {
      code: "SETTINGS_NOT_FOUND",
      statusCode: 404,
    });
  });

  it("creates settings with required fields and the default verification URL", async () => {
    const { service, state } = createSettingsHarness();
    const saved = await service.updateSettings({
      registrationNo: "DL08/0036825",
      certificatePrefix: "JA",
    });

    assert.equal(saved.key, "institute");
    assert.equal(saved.registrationNo, "DL08/0036825");
    assert.equal(saved.certificatePrefix, "JA");
    assert.equal(saved.verificationBaseUrl, "https://www.jamiaacademy.in/certificate");
    assert.deepEqual(state.upserts[0], {
      key: "institute",
      data: {
        registrationNo: "DL08/0036825",
        certificatePrefix: "JA",
        verificationBaseUrl: "https://www.jamiaacademy.in/certificate",
      },
    });
  });

  it("requires registration number and prefix when settings do not exist", async () => {
    const { service } = createSettingsHarness();
    await assertAppError(() => service.updateSettings({ certificatePrefix: "JA" }), {
      code: "SETTINGS_INCOMPLETE",
      statusCode: 400,
    });
    await assertAppError(() => service.updateSettings({ registrationNo: "DL08/0036825" }), {
      code: "SETTINGS_INCOMPLETE",
      statusCode: 400,
    });
  });

  it("merges partial updates into existing settings and reads them back", async () => {
    const existing = {
      key: "institute",
      registrationNo: "DL08/0036825",
      certificatePrefix: "JA",
      verificationBaseUrl: "https://www.jamiaacademy.in/certificate",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-02T00:00:00.000Z"),
    };
    const { service, state } = createSettingsHarness({ existing });

    const fetched = await service.getSettings();
    assert.equal(fetched.registrationNo, "DL08/0036825");

    const updated = await service.updateSettings({
      certificatePrefix: "JAA",
      verificationBaseUrl: "https://www.jamiaacademy.in/verify",
    });
    assert.equal(updated.registrationNo, "DL08/0036825");
    assert.equal(updated.certificatePrefix, "JAA");
    assert.equal(updated.verificationBaseUrl, "https://www.jamiaacademy.in/verify");
    assert.deepEqual(state.upserts[0].data, {
      registrationNo: "DL08/0036825",
      certificatePrefix: "JAA",
      verificationBaseUrl: "https://www.jamiaacademy.in/verify",
    });
  });
});
