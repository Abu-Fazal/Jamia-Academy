import { connectToDatabase } from "../../../config/database.js";
import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { CERTIFICATE_STATUS } from "../certificate.constants.js";
import { createCertificateRepository } from "../certificate.repository.js";
import { normalizeToUtcDateOnly } from "./certificate-date.service.js";
import { createAuditLogService } from "./audit-log.service.js";
import { buildPaginationMeta, normalizeSearchText, parsePagination } from "../utils/pagination.js";
import { toServiceError } from "./service-error.utils.js";

const MANAGEMENT_ERROR_OPTIONS = Object.freeze({
  duplicateCode: "CERTIFICATE_CONFLICT",
  duplicateMessage: "Certificate identifier conflict",
  validationCode: "INVALID_CERTIFICATE_DATA",
  validationMessage: "Certificate data is invalid",
  castCode: "INVALID_CERTIFICATE_ID",
  castMessage: "Invalid certificate identifier",
  unavailableMessage: "Unable to process certificate request right now. Please try again later.",
});

function toAdminCertificateResponse(certificate) {
  return {
    id:
      certificate._id !== undefined && certificate._id !== null
        ? String(certificate._id)
        : undefined,
    studentId: certificate.studentId !== undefined ? String(certificate.studentId) : undefined,
    courseId: certificate.courseId !== undefined ? String(certificate.courseId) : undefined,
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
    revokedAt: certificate.revokedAt ?? null,
    revocationReason: certificate.revocationReason ?? null,
    createdAt: certificate.createdAt,
    updatedAt: certificate.updatedAt,
  };
}

function certificateNotFoundError() {
  return new AppError("Certificate not found", HTTP_STATUS.NOT_FOUND, "CERTIFICATE_NOT_FOUND");
}

export function createCertificateManagementService({
  repository = createCertificateRepository(),
  auditService = createAuditLogService(),
  connectDb = connectToDatabase,
  now = () => new Date(),
} = {}) {
  return {
    async listCertificates(query = {}) {
      try {
        await connectDb();
        const { page, limit, skip } = parsePagination(query);
        const search = normalizeSearchText(query?.search);
        const status = normalizeSearchText(query?.status);

        let items;
        let total;

        if (typeof repository.findPaginated === "function") {
          const result = await repository.findPaginated({ skip, limit, search, status });
          items = result.items;
          total = result.total;
        } else {
          const all = await repository.findAll();
          const filtered = (Array.isArray(all) ? all : []).filter((certificate) => {
            if (status && certificate?.status !== status) {
              return false;
            }
            if (!search) {
              return true;
            }
            const needle = search.toLowerCase();
            return [
              certificate?.certificateNo,
              certificate?.fullNameSnapshot,
              certificate?.courseNameSnapshot,
            ].some((value) => typeof value === "string" && value.toLowerCase().includes(needle));
          });
          total = filtered.length;
          items = filtered.slice(skip, skip + limit);
        }

        return {
          certificates: (Array.isArray(items) ? items : []).map(toAdminCertificateResponse),
          pagination: buildPaginationMeta({ page, limit, total }),
        };
      } catch (error) {
        throw toServiceError(error, MANAGEMENT_ERROR_OPTIONS);
      }
    },

    async getCertificate(certificateId) {
      try {
        await connectDb();
        const certificate = await repository.findById(certificateId);
        if (!certificate) {
          throw certificateNotFoundError();
        }
        return toAdminCertificateResponse(certificate);
      } catch (error) {
        throw toServiceError(error, MANAGEMENT_ERROR_OPTIONS);
      }
    },

    async revokeCertificate(certificateId, input = {}, context = {}) {
      try {
        await connectDb();
        const existing = await repository.findById(certificateId);
        if (!existing) {
          throw certificateNotFoundError();
        }

        if (existing.status === CERTIFICATE_STATUS.REVOKED) {
          throw new AppError(
            "Certificate is already revoked",
            HTTP_STATUS.CONFLICT,
            "CERTIFICATE_ALREADY_REVOKED"
          );
        }

        if (existing.status !== CERTIFICATE_STATUS.ISSUED) {
          throw new AppError(
            "Only issued certificates can be revoked",
            HTTP_STATUS.CONFLICT,
            "CERTIFICATE_NOT_ISSUED"
          );
        }

        const revokeData = {
          revokedAt: normalizeToUtcDateOnly(now()),
        };

        if (typeof input.reason === "string" && input.reason.length > 0) {
          revokeData.revocationReason = input.reason;
        }

        const revoked = await repository.revokeById(certificateId, revokeData);
        if (!revoked) {
          throw new AppError(
            "Certificate could not be revoked because its status changed",
            HTTP_STATUS.CONFLICT,
            "CERTIFICATE_REVOKE_CONFLICT"
          );
        }

        const result = toAdminCertificateResponse(revoked);
        await auditService.record({
          action: "certificate.revoked",
          entityType: "certificate",
          entityId: certificateId,
          before: {
            status: existing.status,
            certificateNo: existing.certificateNo,
          },
          after: {
            status: result.status,
            revokedAt: result.revokedAt,
            revocationReason: result.revocationReason,
          },
          context,
        });

        return result;
      } catch (error) {
        throw toServiceError(error, MANAGEMENT_ERROR_OPTIONS);
      }
    },
  };
}
