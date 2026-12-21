import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createCertificateRepository } from "../certificate.repository.js";
import { createCounterRepository } from "../repositories/counter.repository.js";
import { createCourseRepository } from "../repositories/course.repository.js";
import { createInstituteSettingsRepository } from "../repositories/institute-settings.repository.js";
import { createStudentRepository } from "../repositories/student.repository.js";

describe("certificate production repositories", () => {
  it("increments certificate counters atomically with upsert and no conflicting defaults", async () => {
    const calls = [];
    const CounterModel = {
      async findOneAndUpdate(filter, update, options) {
        calls.push({ filter, update, options });
        return { sequence: 7 };
      },
    };
    const repository = createCounterRepository({ CounterModel });

    const sequence = await repository.nextSequence(" adfa-26 ");

    assert.equal(sequence, 7);
    assert.deepEqual(calls[0].filter, { _id: "ADFA-26" });
    assert.deepEqual(calls[0].update, { $inc: { sequence: 1 } });
    assert.equal(calls[0].options.new, true);
    assert.equal(calls[0].options.upsert, true);
    assert.equal(calls[0].options.setDefaultsOnInsert, false);
    assert.equal(calls[0].options.lean, true);
  });

  it("retries counter upsert duplicate-key races and surfaces other failures", async () => {
    let attempts = 0;
    const retryModel = {
      async findOneAndUpdate() {
        attempts += 1;
        if (attempts < 3) {
          const error = new Error("duplicate key");
          error.code = 11000;
          throw error;
        }
        return { sequence: 3 };
      },
    };
    const retryRepository = createCounterRepository({
      CounterModel: retryModel,
      maxUpsertAttempts: 3,
    });

    assert.equal(await retryRepository.nextSequence("ADFA-26"), 3);
    assert.equal(attempts, 3);

    attempts = 0;
    const failingModel = {
      async findOneAndUpdate() {
        attempts += 1;
        const error = new Error("duplicate key");
        error.code = 11000;
        throw error;
      },
    };
    const failingRepository = createCounterRepository({
      CounterModel: failingModel,
      maxUpsertAttempts: 2,
    });

    await assert.rejects(
      () => failingRepository.nextSequence("ADFA-26"),
      (error) => error.code === 11000
    );
    assert.equal(attempts, 2);
  });

  it("rejects missing counter keys and invalid counter responses", async () => {
    const repository = createCounterRepository({
      CounterModel: {
        async findOneAndUpdate() {
          return null;
        },
      },
    });

    await assert.rejects(() => repository.nextSequence("   "), TypeError);
    await assert.rejects(() => repository.nextSequence("ADFA-26"), /valid sequence/);
  });

  it("finds course, student, and institute settings by identifiers using lean queries", async () => {
    let courseId;
    const courseRepository = createCourseRepository({
      CourseModel: {
        findById(id) {
          courseId = id;
          return { lean: async () => ({ _id: id, code: "ADFA" }) };
        },
      },
    });
    assert.deepEqual(await courseRepository.findById("course-1"), {
      _id: "course-1",
      code: "ADFA",
    });
    assert.equal(courseId, "course-1");

    let studentId;
    const studentRepository = createStudentRepository({
      StudentModel: {
        findById(id) {
          studentId = id;
          return { lean: async () => ({ _id: id, fullName: "Saqib Tauqueer" }) };
        },
      },
    });
    assert.deepEqual(await studentRepository.findById("student-1"), {
      _id: "student-1",
      fullName: "Saqib Tauqueer",
    });
    assert.equal(studentId, "student-1");

    let settingsFilter;
    const settingsRepository = createInstituteSettingsRepository({
      InstituteSettingsModel: {
        findOne(filter) {
          settingsFilter = filter;
          return {
            lean: async () => ({ key: filter.key, registrationNo: "DL08/0036825" }),
          };
        },
      },
    });
    assert.deepEqual(await settingsRepository.findByKey(" Institute "), {
      key: "institute",
      registrationNo: "DL08/0036825",
    });
    assert.deepEqual(settingsFilter, { key: "institute" });
  });

  it("creates certificate documents and returns plain objects", async () => {
    let createInput;
    const certificateRepository = createCertificateRepository({
      CertificateModel: {
        async create(data) {
          createInput = data;
          return {
            toObject: () => ({ _id: "certificate-1", ...data }),
          };
        },
      },
    });

    const result = await certificateRepository.createCertificate({
      certificateNo: "JAADFA/26000001",
      verifyToken: "token",
    });

    assert.deepEqual(createInput, {
      certificateNo: "JAADFA/26000001",
      verifyToken: "token",
    });
    assert.deepEqual(result, {
      _id: "certificate-1",
      certificateNo: "JAADFA/26000001",
      verifyToken: "token",
    });
  });

  it("queries certificate lists, single records, and verify tokens using lean queries", async () => {
    const calls = [];
    const CertificateModel = {
      find(filter) {
        calls.push({ method: "find", filter });
        return {
          sort(sortSpec) {
            calls.push({ method: "sort", sortSpec });
            return {
              async lean() {
                return [{ _id: "certificate-1" }];
              },
            };
          },
        };
      },
      findById(id) {
        calls.push({ method: "findById", id });
        return {
          async lean() {
            return { _id: id };
          },
        };
      },
      findOne(filter) {
        calls.push({ method: "findOne", filter });
        return {
          async lean() {
            return { _id: "certificate-token" };
          },
        };
      },
    };
    const repository = createCertificateRepository({ CertificateModel });

    assert.deepEqual(await repository.findAll(), [{ _id: "certificate-1" }]);
    assert.deepEqual(await repository.findById("certificate-1"), {
      _id: "certificate-1",
    });
    assert.deepEqual(await repository.findByVerifyToken("token-value"), {
      _id: "certificate-token",
    });

    assert.deepEqual(calls[0], { method: "find", filter: {} });
    assert.deepEqual(calls[1], {
      method: "sort",
      sortSpec: { issueDate: -1, createdAt: -1 },
    });
    assert.deepEqual(calls[2], { method: "findById", id: "certificate-1" });
    assert.deepEqual(calls[3], {
      method: "findOne",
      filter: { verifyToken: "token-value" },
    });
  });

  it("revokes only issued certificates and conditionally stores the revocation reason", async () => {
    const calls = [];
    const CertificateModel = {
      findOneAndUpdate(filter, update, options) {
        calls.push({ filter, update, options });
        return {
          async lean() {
            return { _id: "certificate-1", status: "revoked" };
          },
        };
      },
    };
    const repository = createCertificateRepository({ CertificateModel });
    const revokedAt = new Date("2026-12-20T00:00:00.000Z");

    await repository.revokeById("certificate-1", { revokedAt });
    await repository.revokeById("certificate-1", {
      revokedAt,
      revocationReason: "Wrong grade",
    });

    assert.deepEqual(calls[0].filter, {
      _id: "certificate-1",
      status: "issued",
    });
    assert.deepEqual(calls[0].update, {
      $set: { status: "revoked", revokedAt },
    });
    assert.equal(calls[0].options.new, true);
    assert.equal(calls[0].options.runValidators, true);
    assert.deepEqual(calls[1].update, {
      $set: {
        status: "revoked",
        revokedAt,
        revocationReason: "Wrong grade",
      },
    });
  });

  it("loads certificate verification context by student identity, certificates, and settings", async () => {
    const calls = {};

    const repository = createCertificateRepository({
      CertificateStudentModel: {
        find(filter) {
          calls.studentFilter = filter;
          return {
            select(projection) {
              calls.studentProjection = projection;
              return {
                async lean() {
                  return [{ _id: "student-1" }];
                },
              };
            },
          };
        },
      },
      CertificateModel: {
        find(filter) {
          calls.certificateFilter = filter;
          return {
            sort(sortSpec) {
              calls.certificateSort = sortSpec;
              return {
                async lean() {
                  return [{ _id: "certificate-1", status: "issued" }];
                },
              };
            },
          };
        },
      },
      InstituteSettingsModel: {
        findOne(filter) {
          calls.settingsFilter = filter;
          return {
            async lean() {
              return { key: "institute", registrationNo: "DL08/0036825" };
            },
          };
        },
      },
    });

    const result = await repository.findVerificationCertificateContext({
      identityFullName: "rahulkumar",
      identityFatherName: "mohammadkumar",
    });

    assert.equal(calls.studentFilter.fullName instanceof RegExp, true);
    assert.equal(calls.studentFilter.fullName.test("Rahul Kumar"), true);
    assert.equal(calls.studentFilter.fatherName instanceof RegExp, true);
    assert.equal(calls.studentFilter.fatherName.test("Mohammad Kumar"), true);
    assert.deepEqual(calls.studentProjection, { _id: 1 });
    assert.deepEqual(calls.certificateFilter, {
      studentId: ["student-1"],
    });
    assert.deepEqual(calls.certificateSort, {
      issueDate: -1,
      createdAt: -1,
    });
    assert.deepEqual(calls.settingsFilter, { key: "institute" });
    assert.deepEqual(result, {
      certificates: [{ _id: "certificate-1", status: "issued" }],
      settings: { key: "institute", registrationNo: "DL08/0036825" },
    });
  });

  it("loads verification certificates by indexed normalized identity first", async () => {
    const calls = { student: [] };

    const repository = createCertificateRepository({
      CertificateStudentModel: {
        find(filter) {
          calls.student.push(filter);
          return {
            select(projection) {
              calls.studentProjection = projection;
              return {
                async lean() {
                  return [{ _id: "student-1" }];
                },
              };
            },
          };
        },
      },
      CertificateModel: {
        find(filter) {
          calls.certificateFilter = filter;
          return {
            sort(sortSpec) {
              calls.certificateSort = sortSpec;
              return {
                async lean() {
                  return [
                    { _id: "certificate-draft", status: "draft" },
                    { _id: "certificate-issued", status: "issued" },
                  ];
                },
              };
            },
          };
        },
      },
      InstituteSettingsModel: {
        findOne() {
          return {
            async lean() {
              return null;
            },
          };
        },
      },
    });

    const result = await repository.findVerificationCertificatesByIdentity({
      normalizedFullName: "rahul kumar",
      normalizedFatherName: "mohammad kumar",
      identityFullName: "rahulkumar",
      identityFatherName: "mohammadkumar",
    });

    assert.equal(calls.student.length, 1);
    assert.deepEqual(calls.student[0], {
      normalizedFullName: "rahul kumar",
      normalizedFatherName: "mohammad kumar",
    });
    assert.deepEqual(calls.studentProjection, { _id: 1 });
    assert.deepEqual(calls.certificateFilter, { studentId: ["student-1"] });
    assert.deepEqual(calls.certificateSort, { issueDate: -1, createdAt: -1 });
    assert.deepEqual(result, {
      certificates: [{ _id: "certificate-issued", status: "issued" }],
      settings: null,
    });
  });

  it("falls back to space-flexible normalized identity lookup when exact query has no match", async () => {
    const calls = { student: [] };
    let certificateQueryCount = 0;

    const repository = createCertificateRepository({
      CertificateStudentModel: {
        find(filter) {
          calls.student.push(filter);
          const isFirstCall = calls.student.length === 1;
          return {
            select() {
              return {
                async lean() {
                  return isFirstCall ? [] : [{ _id: "student-2" }];
                },
              };
            },
          };
        },
      },
      CertificateModel: {
        find(filter) {
          calls.certificateFilter = filter;
          certificateQueryCount += 1;
          return {
            sort() {
              return {
                async lean() {
                  return [
                    { _id: "certificate-1", status: "issued" },
                    { _id: "certificate-2", status: "revoked" },
                  ];
                },
              };
            },
          };
        },
      },
      InstituteSettingsModel: {
        findOne() {
          return {
            async lean() {
              return { key: "institute" };
            },
          };
        },
      },
    });

    const result = await repository.findVerificationCertificatesByIdentity({
      normalizedFullName: "rahulkumar",
      normalizedFatherName: "mohammadkumar",
      identityFullName: "rahulkumar",
      identityFatherName: "mohammadkumar",
    });

    assert.equal(calls.student.length, 2);
    assert.deepEqual(calls.student[0], {
      normalizedFullName: "rahulkumar",
      normalizedFatherName: "mohammadkumar",
    });
    assert.equal(calls.student[1].normalizedFullName instanceof RegExp, true);
    assert.equal(calls.student[1].normalizedFullName.test("rahul kumar"), true);
    assert.equal(calls.student[1].normalizedFatherName instanceof RegExp, true);
    assert.equal(calls.student[1].normalizedFatherName.test("mohammad kumar"), true);
    assert.equal(certificateQueryCount, 1);
    assert.deepEqual(calls.certificateFilter, { studentId: ["student-2"] });
    assert.deepEqual(result, {
      certificates: [
        { _id: "certificate-1", status: "issued" },
        { _id: "certificate-2", status: "revoked" },
      ],
      settings: { key: "institute" },
    });
  });
});
