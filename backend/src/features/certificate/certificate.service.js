import { connectToDatabase } from "../../config/database.js";
import { HTTP_STATUS } from "../../shared/constants/http-status.js";
import { AppError } from "../../shared/errors/app-error.js";
import {
  CERTIFICATE_STATUS,
  DEFAULT_VERIFICATION_BASE_URL,
  buildSuccessMessage,
  CERTIFICATE_MESSAGES,
} from "./certificate.constants.js";
import { createCertificateRepository } from "./certificate.repository.js";
import { findMatchingCourse } from "./utils/match-course.js";
import {
  normalizeCertificateInput,
  normalizeDisplayText,
  normalizeIdentityKey,
} from "./utils/normalize-student-data.js";

function doesIdentityMatch(student, normalized) {
  const dbFull = normalizeIdentityKey(student.normalizedFullName || student.fullName || "");
  const dbFather = normalizeIdentityKey(
    student.normalizedFatherName || student.fatherName || ""
  );
  return dbFull === normalized.identityFullName && dbFather === normalized.identityFatherName;
}

function findMatchingCertificate(certificates, normalized) {
  const list = Array.isArray(certificates) ? certificates : [];
  const targetCourse = normalizeIdentityKey(normalized.normalizedCourseName);
  const matches = list.filter((certificate) => {
    if (!certificate || typeof certificate !== "object") {
      return false;
    }

    return (
      normalizeIdentityKey(certificate.fullNameSnapshot) === normalized.identityFullName &&
      normalizeIdentityKey(certificate.fatherNameSnapshot) === normalized.identityFatherName &&
      normalizeIdentityKey(certificate.courseNameSnapshot) === targetCourse
    );
  });

  return (
    matches.find((certificate) => certificate.status === CERTIFICATE_STATUS.ISSUED) ||
    matches.find((certificate) => certificate.status === CERTIFICATE_STATUS.REVOKED) ||
    null
  );
}

function buildPublicCertificateData({
  certificate,
  settings,
  fallbackFullName,
  fallbackCourseName,
}) {
  const verificationBaseUrl =
    normalizeDisplayText(settings?.verificationBaseUrl) || DEFAULT_VERIFICATION_BASE_URL;
  const configuredRegistrationNo = normalizeDisplayText(settings?.registrationNo);

  return {
    certificateNo: certificate.certificateNo || "",
    registrationNo: certificate.registrationNo || configuredRegistrationNo,
    fullName: certificate.fullNameSnapshot || fallbackFullName,
    courseName: certificate.courseNameSnapshot || fallbackCourseName,
    durationMonths:
      certificate.durationMonthsSnapshot === undefined
        ? null
        : certificate.durationMonthsSnapshot,
    skills: Array.isArray(certificate.skillsSnapshot)
      ? [...certificate.skillsSnapshot]
      : [],
    grade: certificate.grade || "",
    courseStartDate: certificate.courseStartDate ?? null,
    courseEndDate: certificate.courseEndDate ?? null,
    issueDate: certificate.issueDate ?? null,
    status: certificate.status || CERTIFICATE_STATUS.ISSUED,
    revokedAt: certificate.revokedAt ?? null,
    verificationBaseUrl,
  };
}

export function createCertificateService({
  repository = createCertificateRepository(),
  connectDb = connectToDatabase,
} = {}) {
  return {
    async verifyCertificate(input) {
      const normalized = normalizeCertificateInput(input);

      try {
        await connectDb();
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

      // Canonical path: issued/revoked certificates live in the production
      // certificate collections, so search them first.
      if (typeof repository.findVerificationCertificatesByIdentity === "function") {
        let context;
        try {
          context = await repository.findVerificationCertificatesByIdentity(normalized);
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

        if (context && typeof context === "object") {
          const matchedCertificate = findMatchingCertificate(
            context.certificates,
            normalized
          );

          if (matchedCertificate) {
            const fullName =
              normalizeDisplayText(matchedCertificate.fullNameSnapshot) ||
              normalized.fullName;
            const courseName =
              normalizeDisplayText(matchedCertificate.courseNameSnapshot) ||
              normalized.courseName;

            return {
              verified: true,
              data: {
                fullName,
                courseName,
                message: buildSuccessMessage(fullName, courseName),
                certificate: buildPublicCertificateData({
                  certificate: matchedCertificate,
                  settings: context.settings,
                  fallbackFullName: fullName,
                  fallbackCourseName: courseName,
                }),
              },
            };
          }
        }
      }

      // Legacy fallback: older student records remain searchable, but a
      // certificate is only shown when a real issued/revoked record exists.
      // A legacy match without a certificate returns a clear not-issued result
      // instead of generating a blank printable certificate.
      let candidates;
      try {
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
          code: "CERTIFICATE_NOT_FOUND",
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
            verified: false,
            code: "CERTIFICATE_NOT_ISSUED",
            message: CERTIFICATE_MESSAGES.NOT_ISSUED,
          };
        }
      }

      return {
        verified: false,
        code: "CERTIFICATE_NOT_FOUND",
        message: CERTIFICATE_MESSAGES.NOT_FOUND,
      };
    },
  };
}
