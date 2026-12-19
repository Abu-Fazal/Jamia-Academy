import { connectToDatabase } from "../../../config/database.js";
import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { CERTIFICATE_STATUS, INSTITUTE_SETTINGS_KEY } from "../certificate.constants.js";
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

function isDuplicateKeyError(error) {
  return error?.code === 11000 || error?.cause?.code === 11000;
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
  connectDb = connectToDatabase,
  now = () => new Date(),
  maxIssueAttempts = 3,
} = {}) {
  if (!Number.isInteger(maxIssueAttempts) || maxIssueAttempts < 1) {
    throw new TypeError("maxIssueAttempts must be a positive whole number");
  }

  return {
    async issueCertificate(input) {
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

        if (course.isActive === false) {
          throw new AppError(
            "Course is not active for certificate issuance",
            HTTP_STATUS.BAD_REQUEST,
            "COURSE_INACTIVE"
          );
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
          studentId: student._id ?? input.studentId,
          courseId: course._id ?? input.courseId,
          registrationNo: settings.registrationNo,
          fullNameSnapshot: student.fullName,
          fatherNameSnapshot: student.fatherName,
          courseNameSnapshot: courseName,
          durationMonthsSnapshot: course.durationMonths,
          skillsSnapshot: [...course.skills],
          grade: input.grade,
          courseStartDate,
          courseEndDate,
          issueDate,
          status: CERTIFICATE_STATUS.ISSUED,
        };

        for (let attempt = 1; attempt <= maxIssueAttempts; attempt += 1) {
          const certificateNo = await numberService.generateNextCertificateNumber({
            certificatePrefix: settings.certificatePrefix,
            courseCode: course.code,
            issueDate,
          });
          const verifyToken = tokenService.generateToken();

          try {
            const created = await certificateRepository.createCertificate({
              ...baseCertificateData,
              certificateNo,
              verifyToken,
            });

            return toIssuedCertificateResult(created);
          } catch (error) {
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
