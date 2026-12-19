import { connectToDatabase } from "../../../config/database.js";
import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { createCertificateRepository } from "../certificate.repository.js";
import { createStudentRepository } from "../repositories/student.repository.js";
import { toServiceError } from "./service-error.utils.js";

const LOOKUP_ERROR_OPTIONS = Object.freeze({
  validationCode: "INVALID_CERTIFICATE_DATA",
  validationMessage: "Certificate data is invalid",
  castCode: "INVALID_CERTIFICATE_ID",
  castMessage: "Invalid certificate identifier",
  unavailableCode: "DB_UNAVAILABLE",
  unavailableMessage: "Unable to verify certificate right now. Please try again later.",
});

function notFoundError() {
  return new AppError("Certificate not found", HTTP_STATUS.NOT_FOUND, "CERTIFICATE_NOT_FOUND");
}

function toPublicCertificateData(certificate, student) {
  return {
    certificateNo: certificate.certificateNo,
    registrationNo: certificate.registrationNo,
    fullName: certificate.fullNameSnapshot || student?.fullName,
    fatherName: certificate.fatherNameSnapshot || student?.fatherName,
    courseName: certificate.courseNameSnapshot,
    durationMonths: certificate.durationMonthsSnapshot,
    skills: Array.isArray(certificate.skillsSnapshot) ? [...certificate.skillsSnapshot] : [],
    grade: certificate.grade,
    courseStartDate: certificate.courseStartDate,
    courseEndDate: certificate.courseEndDate,
    issueDate: certificate.issueDate,
    status: certificate.status,
    revokedAt: certificate.revokedAt ?? null,
  };
}

export function createCertificateTokenLookupService({
  certificateRepository = createCertificateRepository(),
  studentRepository = createStudentRepository(),
  connectDb = connectToDatabase,
} = {}) {
  return {
    async lookupByToken(verifyToken) {
      try {
        await connectDb();

        const certificate = await certificateRepository.findByVerifyToken(verifyToken);
        if (!certificate) {
          throw notFoundError();
        }

        let student = null;
        if (!certificate.fullNameSnapshot || !certificate.fatherNameSnapshot) {
          student = await studentRepository.findById(certificate.studentId);
          if (!student) {
            throw new AppError(
              "Student record for this certificate is unavailable",
              HTTP_STATUS.NOT_FOUND,
              "CERTIFICATE_STUDENT_NOT_FOUND"
            );
          }
        }

        return toPublicCertificateData(certificate, student);
      } catch (error) {
        throw toServiceError(error, LOOKUP_ERROR_OPTIONS);
      }
    },
  };
}
