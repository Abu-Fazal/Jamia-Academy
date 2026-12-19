import assert from "node:assert/strict";
import { describe, it } from "node:test";
import mongoose from "mongoose";
import { CertificateCounter } from "../models/certificate-counter.model.js";
import { CertificateStudent } from "../models/certificate-student.model.js";
import { Certificate } from "../models/certificate.model.js";
import { Course } from "../models/course.model.js";
import { InstituteSettings } from "../models/institute-settings.model.js";

const STUDENT_ID = new mongoose.Types.ObjectId("64b7f0f0f0f0f0f0f0f0f0f0");
const COURSE_ID = new mongoose.Types.ObjectId("64b7f0f0f0f0f0f0f0f0f0f1");

async function getValidationError(document) {
  try {
    await document.validate();
    return null;
  } catch (error) {
    return error;
  }
}

function buildIssuedCertificate(overrides = {}) {
  return new Certificate({
    studentId: STUDENT_ID,
    courseId: COURSE_ID,
    certificateNo: "jaadfa/26102301",
    registrationNo: "dl08/0036825",
    fullNameSnapshot: "  Saqib   Tauqueer ",
    fatherNameSnapshot: " Mohammad   Tauqueer ",
    courseNameSnapshot: "  Advanced   Diploma in Financial Accounting ",
    durationMonthsSnapshot: 6,
    skillsSnapshot: [" Tally Prime ", "tally prime", "MS Word"],
    grade: "s",
    courseStartDate: new Date("2026-06-12T00:00:00.000Z"),
    courseEndDate: new Date("2026-12-12T00:00:00.000Z"),
    issueDate: new Date("2026-12-12T00:00:00.000Z"),
    verifyToken: "AbCdEfGhIjKlMnOpQrStUvWxYz012345",
    ...overrides,
  });
}

describe("certificate models", () => {
  it("normalizes Course fields and defines required indexes", async () => {
    const course = new Course({
      name: "  advanced   diploma in financial accounting ",
      code: " adfa ",
      durationMonths: 6,
      skills: [" Tally Prime ", "tally prime", "MS Word"],
    });

    assert.equal(await getValidationError(course), null);
    assert.equal(course.name, "ADVANCED DIPLOMA IN FINANCIAL ACCOUNTING");
    assert.equal(course.displayName, "ADVANCED DIPLOMA IN FINANCIAL ACCOUNTING");
    assert.equal(course.code, "ADFA");
    assert.deepEqual(course.skills, ["Tally Prime", "MS Word"]);
    assert.equal(course.isActive, true);
    assert.equal(Course.collection.name, "courses");

    const indexes = Course.schema.indexes();
    const codeIndex = indexes.find(([fields]) => fields.code === 1);
    const nameIndex = indexes.find(([fields]) => fields.name === 1);

    assert.equal(codeIndex[1].unique, true);
    assert.equal(nameIndex[1].unique, true);
    assert.equal(nameIndex[1].collation.locale, "en");
    assert.ok(indexes.some(([fields]) => fields.isActive === 1 && fields.name === 1));
  });

  it("rejects invalid Course field values", async () => {
    const course = new Course({
      name: "A",
      code: "!",
      durationMonths: 1.5,
      skills: [],
    });

    const error = await getValidationError(course);
    assert.ok(error);
    assert.ok(error.errors.name);
    assert.ok(error.errors.code);
    assert.ok(error.errors.durationMonths);
    assert.ok(error.errors.skills);
  });

  it("normalizes CertificateStudent names and identity keys", async () => {
    const student = new CertificateStudent({
      fullName: "  rahul   kumar ",
      fatherName: " mohammad   kumar ",
    });

    assert.equal(await getValidationError(student), null);
    assert.equal(student.fullName, "rahul kumar");
    assert.equal(student.fatherName, "mohammad kumar");
    assert.equal(student.normalizedFullName, "rahul kumar");
    assert.equal(student.normalizedFatherName, "mohammad kumar");
    assert.equal(CertificateStudent.collection.name, "certificate_students");

    const identityIndex = CertificateStudent.schema
      .indexes()
      .find(([fields]) => fields.normalizedFullName === 1);
    assert.deepEqual(identityIndex[0], {
      normalizedFullName: 1,
      normalizedFatherName: 1,
    });
  });

  it("validates and normalizes an issued Certificate", async () => {
    const certificate = buildIssuedCertificate();

    assert.equal(await getValidationError(certificate), null);
    assert.equal(certificate.certificateNo, "JAADFA/26102301");
    assert.equal(certificate.registrationNo, "DL08/0036825");
    assert.equal(certificate.fullNameSnapshot, "Saqib Tauqueer");
    assert.equal(certificate.fatherNameSnapshot, "Mohammad Tauqueer");
    assert.equal(certificate.courseNameSnapshot, "Advanced Diploma in Financial Accounting");
    assert.equal(certificate.grade, "S");
    assert.deepEqual(certificate.skillsSnapshot, ["Tally Prime", "MS Word"]);
    assert.equal(certificate.verifyToken, "AbCdEfGhIjKlMnOpQrStUvWxYz012345");
    assert.equal(certificate.status, "issued");
    assert.equal(Certificate.collection.name, "certificates");
  });

  it("requires issued-only fields for issued and revoked Certificates", async () => {
    const missing = new Certificate({
      studentId: STUDENT_ID,
      courseId: COURSE_ID,
      registrationNo: "DL08/0036825",
    });

    const error = await getValidationError(missing);
    assert.ok(error);
    for (const field of [
      "certificateNo",
      "courseNameSnapshot",
      "durationMonthsSnapshot",
      "skillsSnapshot",
      "grade",
      "courseStartDate",
      "courseEndDate",
      "issueDate",
      "verifyToken",
    ]) {
      assert.ok(error.errors[field], `expected validation error for ${field}`);
    }

    const pending = new Certificate({
      studentId: STUDENT_ID,
      courseId: COURSE_ID,
      registrationNo: "DL08/0036825",
      status: "pending_info",
    });
    assert.equal(await getValidationError(pending), null);
  });

  it("validates revoked status and certificate date order", async () => {
    const revoked = buildIssuedCertificate({ status: "revoked" });
    const revokedError = await getValidationError(revoked);
    assert.ok(revokedError);
    assert.ok(revokedError.errors.revokedAt);

    const validRevoked = buildIssuedCertificate({
      status: "revoked",
      revokedAt: new Date("2026-12-13T00:00:00.000Z"),
      revocationReason: "Issued with incorrect grade",
    });
    assert.equal(await getValidationError(validRevoked), null);

    const badEndDate = buildIssuedCertificate({
      courseStartDate: new Date("2026-12-12T00:00:00.000Z"),
      courseEndDate: new Date("2026-06-12T00:00:00.000Z"),
    });
    assert.ok((await getValidationError(badEndDate)).errors.courseEndDate);

    const earlyIssueDate = buildIssuedCertificate({
      issueDate: new Date("2026-12-11T00:00:00.000Z"),
    });
    assert.ok((await getValidationError(earlyIssueDate)).errors.issueDate);
  });

  it("rejects invalid Certificate token, number, grade, duration, and status", async () => {
    const certificate = buildIssuedCertificate({
      certificateNo: "INVALID",
      verifyToken: "short-token",
      grade: "A!",
      durationMonthsSnapshot: 6.5,
      status: "unknown",
    });

    const error = await getValidationError(certificate);
    assert.ok(error);
    assert.ok(error.errors.certificateNo);
    assert.ok(error.errors.verifyToken);
    assert.ok(error.errors.grade);
    assert.ok(error.errors.durationMonthsSnapshot);
    assert.ok(error.errors.status);
  });

  it("defines unique partial indexes and query indexes for Certificate", () => {
    const indexes = Certificate.schema.indexes();
    const certificateNoIndex = indexes.find(([fields]) => fields.certificateNo === 1);
    const verifyTokenIndex = indexes.find(([fields]) => fields.verifyToken === 1);

    assert.equal(certificateNoIndex[1].unique, true);
    assert.deepEqual(certificateNoIndex[1].partialFilterExpression, {
      certificateNo: { $type: "string" },
    });
    assert.equal(verifyTokenIndex[1].unique, true);
    assert.deepEqual(verifyTokenIndex[1].partialFilterExpression, {
      verifyToken: { $type: "string" },
    });
    assert.ok(
      indexes.some(
        ([fields]) => fields.studentId === 1 && fields.courseId === 1 && fields.issueDate === -1
      )
    );
    assert.ok(indexes.some(([fields]) => fields.courseId === 1 && fields.issueDate === -1));
    assert.ok(indexes.some(([fields]) => fields.status === 1 && fields.issueDate === -1));
  });

  it("normalizes CertificateCounter keys and validates its sequence", async () => {
    const counter = new CertificateCounter({ _id: " adfa-26 " });
    assert.equal(await getValidationError(counter), null);
    assert.equal(counter._id, "ADFA-26");
    assert.equal(counter.sequence, 0);
    assert.equal(CertificateCounter.collection.name, "certificateCounters");

    const negative = new CertificateCounter({ _id: "ADFA-27", sequence: -1 });
    assert.ok((await getValidationError(negative)).errors.sequence);

    const fractional = new CertificateCounter({ _id: "ADFA-28", sequence: 1.5 });
    assert.ok((await getValidationError(fractional)).errors.sequence);
  });

  it("normalizes InstituteSettings and validates its unique key", async () => {
    const settings = new InstituteSettings({
      registrationNo: " dl08/0036825 ",
      certificatePrefix: " ja ",
    });

    assert.equal(await getValidationError(settings), null);
    assert.equal(settings.key, "institute");
    assert.equal(settings.registrationNo, "DL08/0036825");
    assert.equal(settings.certificatePrefix, "JA");
    assert.equal(settings.verificationBaseUrl, "https://www.jamiaacademy.in/certificate");
    assert.equal(InstituteSettings.collection.name, "instituteSettings");

    const keyIndex = InstituteSettings.schema.indexes().find(([fields]) => fields.key === 1);
    assert.equal(keyIndex[1].unique, true);

    const invalid = new InstituteSettings({
      registrationNo: "!",
      certificatePrefix: "J",
      verificationBaseUrl: "ftp://example.com/certificate",
    });
    const error = await getValidationError(invalid);
    assert.ok(error);
    assert.ok(error.errors.registrationNo);
    assert.ok(error.errors.certificatePrefix);
    assert.ok(error.errors.verificationBaseUrl);
  });
});
