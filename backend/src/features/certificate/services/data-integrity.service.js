import mongoose from "mongoose";
import { connectToDatabase, disconnectFromDatabase } from "../../../config/database.js";
import { AuditLog } from "../models/audit-log.model.js";
import { CertificateCounter } from "../models/certificate-counter.model.js";
import { CertificateStudent } from "../models/certificate-student.model.js";
import { Certificate } from "../models/certificate.model.js";
import { Course } from "../models/course.model.js";
import { Student } from "../models/student.model.js";
import { RateLimitHit } from "../../../shared/models/rate-limit-hit.model.js";

export const DATA_INTEGRITY_MODELS = Object.freeze({
  Certificate,
  CertificateStudent,
  CertificateCounter,
  Course,
  AuditLog,
  Student,
  RateLimitHit,
});

const MISSING_IDENTITY_FILTER = Object.freeze({
  $or: [
    { identityFullName: null },
    { identityFatherName: null },
    { identityFullName: "" },
    { identityFatherName: "" },
  ],
});

function trustedInFilter(field, ids) {
  return { [field]: mongoose.trusted({ $in: ids }) };
}

async function countDuplicateValues(model, field) {
  const groups = await model.aggregate([
    { $match: { [field]: { $type: "string" } } },
    { $group: { _id: `$${field}`, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $limit: 20 },
  ]);
  return Array.isArray(groups) ? groups.length : 0;
}

async function countDuplicateIssuedPairs(model) {
  const groups = await model.aggregate([
    { $match: { status: "issued" } },
    {
      $group: {
        _id: { studentId: "$studentId", courseId: "$courseId" },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 1 } } },
    { $limit: 20 },
  ]);
  return Array.isArray(groups) ? groups.length : 0;
}

async function countOrphans(model, referenceField, targetModel) {
  const rawIds = await model.distinct(referenceField, {});
  const ids = (Array.isArray(rawIds) ? rawIds : []).filter(
    (value) => value !== null && value !== undefined
  );
  if (ids.length === 0) {
    return 0;
  }
  const existing = await targetModel.countDocuments(trustedInFilter("_id", ids));
  return Math.max(ids.length - (Number(existing) || 0), 0);
}

export async function runDataIntegrityAudit({
  models = DATA_INTEGRITY_MODELS,
  connectDb = connectToDatabase,
  disconnectDb = disconnectFromDatabase,
} = {}) {
  const {
    Certificate: certificateModel,
    CertificateStudent: studentModel,
    CertificateCounter: counterModel,
    Course: courseModel,
    AuditLog: auditLogModel,
    Student: legacyStudentModel,
  } = models;

  let result;
  let primaryError;

  try {
    await connectDb();

    const [
      certificatesTotal,
      issuedCount,
      revokedCount,
      studentsTotal,
      coursesTotal,
      auditLogsTotal,
      legacyStudentsTotal,
      countersTotal,
      invalidCounters,
      pendingIdentityKeys,
      duplicateCertificateNumbers,
      duplicateVerifyTokens,
      duplicateIssuedPairs,
      orphanStudentReferences,
      orphanCourseReferences,
    ] = await Promise.all([
      certificateModel.countDocuments({}),
      certificateModel.countDocuments({ status: "issued" }),
      certificateModel.countDocuments({ status: "revoked" }),
      studentModel.countDocuments({}),
      courseModel.countDocuments({}),
      auditLogModel.countDocuments({}),
      legacyStudentModel.countDocuments({}),
      counterModel.countDocuments({}),
      counterModel.countDocuments({ sequence: mongoose.trusted({ $lt: 0 }) }),
      studentModel.countDocuments(MISSING_IDENTITY_FILTER),
      countDuplicateValues(certificateModel, "certificateNo"),
      countDuplicateValues(certificateModel, "verifyToken"),
      countDuplicateIssuedPairs(certificateModel),
      countOrphans(certificateModel, "studentId", studentModel),
      countOrphans(certificateModel, "courseId", courseModel),
    ]);

    const checks = [
      {
        name: "duplicateCertificateNumbers",
        status: duplicateCertificateNumbers > 0 ? "error" : "ok",
        count: duplicateCertificateNumbers,
      },
      {
        name: "duplicateVerifyTokens",
        status: duplicateVerifyTokens > 0 ? "error" : "ok",
        count: duplicateVerifyTokens,
      },
      {
        name: "duplicateIssuedCertificates",
        status: duplicateIssuedPairs > 0 ? "error" : "ok",
        count: duplicateIssuedPairs,
      },
      {
        name: "orphanStudentReferences",
        status: orphanStudentReferences > 0 ? "error" : "ok",
        count: orphanStudentReferences,
      },
      {
        name: "orphanCourseReferences",
        // Issued and revoked certificates keep display-safe course snapshots, so a
        // missing course master row does not break public verification or downloads.
        status: "warning",
        count: orphanCourseReferences,
      },
      {
        name: "identityKeyBackfill",
        status: pendingIdentityKeys > 0 ? "error" : "ok",
        count: pendingIdentityKeys,
      },
      {
        name: "negativeCounters",
        status: invalidCounters > 0 ? "error" : "ok",
        count: invalidCounters,
      },
      {
        name: "legacyStudentRecords",
        status: "info",
        count: Number(legacyStudentsTotal) || 0,
      },
    ];

    result = {
      ok: checks.every((check) => check.status !== "error"),
      generatedAt: new Date().toISOString(),
      counts: {
        certificates: Number(certificatesTotal) || 0,
        issuedCertificates: Number(issuedCount) || 0,
        revokedCertificates: Number(revokedCount) || 0,
        students: Number(studentsTotal) || 0,
        courses: Number(coursesTotal) || 0,
        auditLogs: Number(auditLogsTotal) || 0,
        legacyStudents: Number(legacyStudentsTotal) || 0,
        certificateCounters: Number(countersTotal) || 0,
      },
      checks,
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
