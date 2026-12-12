import { connectToDatabase } from "../../config/database.js";
import { HTTP_STATUS } from "../../shared/constants/http-status.js";
import { AppError } from "../../shared/errors/app-error.js";
import { buildSuccessMessage, CERTIFICATE_MESSAGES } from "./certificate.constants.js";
import { createCertificateRepository } from "./certificate.repository.js";
import { findMatchingCourse } from "./utils/match-course.js";
import {
  normalizeCertificateInput,
  normalizeIdentityKey,
} from "./utils/normalize-student-data.js";

function doesIdentityMatch(student, normalized) {
  const dbFull = normalizeIdentityKey(student.normalizedFullName || student.fullName || "");
  const dbFather = normalizeIdentityKey(
    student.normalizedFatherName || student.fatherName || ""
  );
  return dbFull === normalized.identityFullName && dbFather === normalized.identityFatherName;
}

export function createCertificateService({
  repository = createCertificateRepository(),
  connectDb = connectToDatabase,
} = {}) {
  return {
    async verifyCertificate(input) {
      const normalized = normalizeCertificateInput(input);

      let candidates;
      try {
        await connectDb();
        candidates = await repository.findStudentsByIdentity(normalized);
      } catch (err) {
        if (err instanceof AppError) {
          throw err;
        }
        throw new AppError(
          CERTIFICATE_MESSAGES.DB_UNAVAILABLE,
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          "DB_UNAVAILABLE"
        );
      }

      if (!Array.isArray(candidates) || candidates.length === 0) {
        return {
          verified: false,
          message: CERTIFICATE_MESSAGES.NOT_FOUND,
        };
      }

      for (const student of candidates) {
        if (!doesIdentityMatch(student, normalized)) {
          continue;
        }
        const matchedCourse = findMatchingCourse(student.courses, normalized.normalizedCourseName);
        if (matchedCourse) {
          return {
            verified: true,
            data: {
              fullName: student.fullName,
              courseName: matchedCourse.name,
              message: buildSuccessMessage(student.fullName, matchedCourse.name),
            },
          };
        }
      }

      return {
        verified: false,
        message: CERTIFICATE_MESSAGES.NOT_FOUND,
      };
    },
  };
}
