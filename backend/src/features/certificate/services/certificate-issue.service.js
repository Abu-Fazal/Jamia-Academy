import { connectToDatabase } from "../../../config/database.js";
import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import {
  CERTIFICATE_STATUS,
  DEFAULT_CERTIFICATE_GRADE,
  INSTITUTE_SETTINGS_KEY,
} from "../certificate.constants.js";
import { createCertificateRepository } from "../certificate.repository.js";
import { createCourseRepository } from "../repositories/course.repository.js";
import { createInstituteSettingsRepository } from "../repositories/institute-settings.repository.js";
import { createStudentRepository } from "../repositories/student.repository.js";
import { normalizeDisplayText } from "../utils/normalize-student-data.js";
import {
  calculateCourseEndDate,
  normalizeToUtcDateOnly,
  resolveIssueDate,
} from "./certificate-date.service.js";
import { createCertificateNumberService } from "./certificate-number.service.js";
import { createCertificateTokenService } from "./certificate-token.service.js";
import { createAuditLogService } from "./audit-log.service.js";

function isDuplicateKeyError(error) {
  return error?.code === 11000 || error?.cause?.code === 11000;
}

function isIssuedCertificateDuplicateError(error) {
  return [error, error?.cause].some((item) => {
    if (!item || item.code !== 11000) {
      return false;
    }

    const pattern = item.keyPattern;
    if (
      pattern &&
      Object.prototype.hasOwnProperty.call(pattern, "studentId") &&
      Object.prototype.hasOwnProperty.call(pattern, "courseId")
    ) {
      return true;
    }

    return (
      typeof item.message === "string" &&
      item.message.includes("uniq_issued_certificate_student_course")
    );
  });
}

function certificateAlreadyIssuedError() {
  return new AppError(
    "An issued certificate already exists for this student and course. Revoke it before issuing a new one.",
    HTTP_STATUS.CONFLICT,
    "CERTIFICATE_ALREADY_ISSUED"
  );
}

function toIssuedCertificateResult(certificate) {
  return {
    id: certificate._id ? String(certificate._id) : undefined,
    studentId: String(certificate.studentId),
    courseId: String(certificate.courseId),
    certificateNo: certificate.certificateNo,
    registrationNo: certificate.registrationNo,
    fullNameSnapshot: certificate.fullNameSnapshot,
    fatherNameSnapshot: certificate.fatherNameSnapshot,
    courseNameSnapshot: certificate.courseNameSnapshot,
    durationMonthsSnapshot: certificate.durationMonthsSnapshot,
    skillsSnapshot: Array.isArray(certificate.skillsSnapshot)
      ? [...certificate.skillsSnapshot]
      : [],
    grade: certificate.grade,
    courseStartDate: certificate.courseStartDate,
    courseEndDate: certificate.courseEndDate,
    issueDate: certificate.issueDate,
    verifyToken: certificate.verifyToken,
    status: certificate.status,
  };
}

export function createCertificateIssueService({
  certificateRepository = createCertificateRepository(),
  courseRepository = createCourseRepository(),
  studentRepository = createStudentRepository(),
  settingsRepository = createInstituteSettingsRepository(),
  numberService = createCertificateNumberService(),
  tokenService = createCertificateTokenService(),
  auditService = createAuditLogService(),
  connectDb = connectToDatabase,
  now = () => new Date(),
  maxIssueAttempts = 3,
} = {}) {
  if (!Number.isInteger(maxIssueAttempts) || maxIssueAttempts < 1) {
    throw new TypeError("maxIssueAttempts must be a positive whole number");
  }

  return {
    async issueCertificate(input, context = {}) {
      try {
        await connectDb();

        const student = await studentRepository.findById(input.studentId);
        if (!student) {
          throw new AppError(
            "Student record not found",
            HTTP_STATUS.NOT_FOUND,
            "STUDENT_NOT_FOUND"
          );
        }

        const course = await courseRepository.findById(input.courseId);
        if (!course) {
          throw new AppError("Course record not found", HTTP_STATUS.NOT_FOUND, "COURSE_NOT_FOUND");
        }

        const studentId = student._id ?? input.studentId;
        const courseId = course._id ?? input.courseId;

        if (typeof certificateRepository.findIssuedByStudentAndCourse === "function") {
          const existingIssued = await certificateRepository.findIssuedByStudentAndCourse(
            studentId,
            courseId
          );
          if (existingIssued) {
            throw certificateAlreadyIssuedError();
          }
        }

        if (!Number.isInteger(course.durationMonths) || course.durationMonths < 1) {
          throw new AppError(
            "Course duration is invalid for certificate issuance",
            HTTP_STATUS.BAD_REQUEST,
            "COURSE_DATA_INCOMPLETE"
          );
        }

        const courseName = normalizeDisplayText(course.displayName || course.name);
        if (!courseName) {
          throw new AppError(
            "Course name is missing for certificate issuance",
            HTTP_STATUS.BAD_REQUEST,
            "COURSE_DATA_INCOMPLETE"
          );
        }

        if (!Array.isArray(course.skills) || course.skills.length === 0) {
          throw new AppError(
            "Course skills are not configured for certificate issuance",
            HTTP_STATUS.BAD_REQUEST,
            "COURSE_DATA_INCOMPLETE"
          );
        }

        const settings = await settingsRepository.findByKey(INSTITUTE_SETTINGS_KEY);
        if (!settings) {
          throw new AppError(
            "Institute certificate settings are not configured",
            HTTP_STATUS.SERVICE_UNAVAILABLE,
            "SETTINGS_NOT_FOUND"
          );
        }

        if (
          typeof settings.registrationNo !== "string" ||
          settings.registrationNo.trim().length === 0 ||
          typeof settings.certificatePrefix !== "string" ||
          settings.certificatePrefix.trim().length === 0
        ) {
          throw new AppError(
            "Institute certificate settings are incomplete",
            HTTP_STATUS.SERVICE_UNAVAILABLE,
            "SETTINGS_INCOMPLETE"
          );
        }

        const courseStartDate = normalizeToUtcDateOnly(input.courseStartDate);
        const courseEndDate = calculateCourseEndDate({
          courseStartDate,
          durationMonths: course.durationMonths,
        });
        const issueDate = resolveIssueDate({
          issueDate: input.issueDate,
          courseEndDate,
          now,
        });

        const baseCertificateData = {
          studentId,
          courseId,
          registrationNo: settings.registrationNo,
          fullNameSnapshot: student.fullName,
          fatherNameSnapshot: student.fatherName,
          courseNameSnapshot: courseName,
          durationMonthsSnapshot: course.durationMonths,
          skillsSnapshot: [...course.skills],
          grade: input.grade ?? DEFAULT_CERTIFICATE_GRADE,
          courseStartDate,
          courseEndDate,
          issueDate,
          status: CERTIFICATE_STATUS.ISSUED,
        };

        let lastAllocation = null;

        for (let attempt = 1; attempt <= maxIssueAttempts; attempt += 1) {
          const allocation =
            typeof numberService.allocateCertificateNumber === "function"
              ? await numberService.allocateCertificateNumber({
                  certificatePrefix: settings.certificatePrefix,
                  courseCode: course.code,
                  issueDate,
                })
              : {
                  certificateNo: await numberService.generateNextCertificateNumber({
                    certificatePrefix: settings.certificatePrefix,
                    courseCode: course.code,
                    issueDate,
                  }),
                };
          lastAllocation = allocation;
          const verifyToken = tokenService.generateToken();
          let created = false;

          try {
            const createdCertificate = await certificateRepository.createCertificate({
              ...baseCertificateData,
              certificateNo: allocation.certificateNo,
              verifyToken,
            });
            created = true;

            const result = toIssuedCertificateResult(createdCertificate);
            const auditAfter = { ...result };
            delete auditAfter.verifyToken;
            await auditService.record({
              action: "certificate.issued",
              entityType: "certificate",
              entityId: result.id,
              before: null,
              after: auditAfter,
              context,
            });

            return result;
          } catch (error) {
            if (!created) {
              if (typeof numberService.releaseNumber === "function") {
                await numberService.releaseNumber(allocation);
              }
              lastAllocation = null;
            }

            if (isIssuedCertificateDuplicateError(error)) {
              throw certificateAlreadyIssuedError();
            }

            if (isDuplicateKeyError(error)) {
              if (attempt < maxIssueAttempts) {
                continue;
              }

              throw new AppError(
                "Unable to allocate a unique certificate identifier. Please try again.",
                HTTP_STATUS.SERVICE_UNAVAILABLE,
                "CERTIFICATE_ID_CONFLICT"
              );
            }

            throw error;
          }
        }

        if (lastAllocation && typeof numberService.releaseNumber === "function") {
          await numberService.releaseNumber(lastAllocation);
        }

        throw new AppError(
          "Unable to issue certificate right now. Please try again later.",
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          "CERTIFICATE_ISSUE_FAILED"
        );
      } catch (error) {
        if (error instanceof AppError) {
          throw error;
        }

        if (error?.name === "ValidationError") {
          throw new AppError(
            "Certificate data is invalid",
            HTTP_STATUS.BAD_REQUEST,
            "INVALID_CERTIFICATE_DATA"
          );
        }

        if (error?.name === "CastError") {
          throw new AppError(
            "Invalid student or course identifier",
            HTTP_STATUS.BAD_REQUEST,
            "INVALID_IDENTIFIER"
          );
        }

        throw new AppError(
          "Unable to issue certificate right now. Please try again later.",
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          "DB_UNAVAILABLE"
        );
      }
    },
  };
}
