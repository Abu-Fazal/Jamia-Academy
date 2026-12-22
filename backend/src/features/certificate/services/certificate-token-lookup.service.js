import { connectToDatabase } from "../../../config/database.js";
import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { DEFAULT_VERIFICATION_BASE_URL, INSTITUTE_SETTINGS_KEY } from "../certificate.constants.js";
import { createCertificateRepository } from "../certificate.repository.js";
import { createInstituteSettingsRepository } from "../repositories/institute-settings.repository.js";
import { createStudentRepository } from "../repositories/student.repository.js";
import { normalizeDisplayText } from "../utils/normalize-student-data.js";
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

function toPublicCertificateData(certificate, student, verificationBaseUrl) {
  return {
    certificateNo: certificate.certificateNo,
    registrationNo: certificate.registrationNo,
    fullName: certificate.fullNameSnapshot || student?.fullName,
    courseName: certificate.courseNameSnapshot,
    durationMonths: certificate.durationMonthsSnapshot,
    skills: Array.isArray(certificate.skillsSnapshot) ? [...certificate.skillsSnapshot] : [],
    grade: certificate.grade,
    courseStartDate: certificate.courseStartDate,
    courseEndDate: certificate.courseEndDate,
    issueDate: certificate.issueDate,
    status: certificate.status,
    revokedAt: certificate.revokedAt ?? null,
    verificationBaseUrl,
  };
}

export function createCertificateTokenLookupService({
  certificateRepository = createCertificateRepository(),
  studentRepository = createStudentRepository(),
  settingsRepository = createInstituteSettingsRepository(),
  connectDb = connectToDatabase,
} = {}) {
  async function buildPublicCertificate(certificate) {
    if (!certificate) {
      throw notFoundError();
    }

    let student = null;
    if (!certificate.fullNameSnapshot) {
      student = await studentRepository.findById(certificate.studentId);
      if (!student) {
        throw new AppError(
          "Student record for this certificate is unavailable",
          HTTP_STATUS.NOT_FOUND,
          "CERTIFICATE_STUDENT_NOT_FOUND"
        );
      }
    }

    const settings = await settingsRepository.findByKey(INSTITUTE_SETTINGS_KEY);
    const verificationBaseUrl =
      normalizeDisplayText(settings?.verificationBaseUrl) || DEFAULT_VERIFICATION_BASE_URL;

    return toPublicCertificateData(certificate, student, verificationBaseUrl);
  }

  return {
    async lookupByToken(verifyToken) {
      try {
        await connectDb();
        const certificate = await certificateRepository.findByVerifyToken(verifyToken);
        return await buildPublicCertificate(certificate);
      } catch (error) {
        throw toServiceError(error, LOOKUP_ERROR_OPTIONS);
      }
    },

    async lookupByCertificateNo(certificateNo) {
      try {
        await connectDb();
        const certificate = await certificateRepository.findByCertificateNo(certificateNo);
        return await buildPublicCertificate(certificate);
      } catch (error) {
        throw toServiceError(error, LOOKUP_ERROR_OPTIONS);
      }
    },
  };
}
