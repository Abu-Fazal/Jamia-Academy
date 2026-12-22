import { connectToDatabase } from "../../../config/database.js";
import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { createCertificateRepository } from "../certificate.repository.js";
import { createStudentRepository } from "../repositories/student.repository.js";
import { normalizeText } from "../utils/normalize-student-data.js";
import { buildPaginationMeta, normalizeSearchText, parsePagination } from "../utils/pagination.js";
import { createAuditLogService } from "./audit-log.service.js";
import { toServiceError } from "./service-error.utils.js";

const STUDENT_ERROR_OPTIONS = Object.freeze({
  validationCode: "INVALID_STUDENT_DATA",
  validationMessage: "Student data is invalid",
  castCode: "INVALID_STUDENT_ID",
  castMessage: "Invalid student identifier",
  unavailableMessage: "Unable to process student request right now. Please try again later.",
});

function toStudentResponse(student) {
  return {
    id: student._id !== undefined && student._id !== null ? String(student._id) : undefined,
    fullName: student.fullName,
    fatherName: student.fatherName,
    createdAt: student.createdAt,
    updatedAt: student.updatedAt,
  };
}

function studentNotFoundError() {
  return new AppError("Student record not found", HTTP_STATUS.NOT_FOUND, "STUDENT_NOT_FOUND");
}

function filterStudents(items, search) {
  const text = normalizeSearchText(search).toLowerCase();
  if (!text) {
    return items;
  }
  return items.filter((student) =>
    [student?.fullName, student?.fatherName].some(
      (value) => typeof value === "string" && value.toLowerCase().includes(text)
    )
  );
}

export function createStudentService({
  repository = createStudentRepository(),
  certificateRepository = createCertificateRepository(),
  auditService = createAuditLogService(),
  connectDb = connectToDatabase,
} = {}) {
  return {
    async listStudents(query = {}) {
      try {
        await connectDb();
        const { page, limit, skip } = parsePagination(query);
        const search = normalizeSearchText(query?.search);

        let items;
        let total;

        if (typeof repository.findPaginated === "function") {
          const result = await repository.findPaginated({ skip, limit, search });
          items = result.items;
          total = result.total;
        } else {
          const all = await repository.findAll();
          const filtered = filterStudents(all, search);
          total = filtered.length;
          items = filtered.slice(skip, skip + limit);
        }

        return {
          students: (Array.isArray(items) ? items : []).map(toStudentResponse),
          pagination: buildPaginationMeta({ page, limit, total }),
        };
      } catch (error) {
        throw toServiceError(error, STUDENT_ERROR_OPTIONS);
      }
    },

    async getStudent(studentId) {
      try {
        await connectDb();
        const student = await repository.findById(studentId);
        if (!student) {
          throw studentNotFoundError();
        }
        return toStudentResponse(student);
      } catch (error) {
        throw toServiceError(error, STUDENT_ERROR_OPTIONS);
      }
    },

    async createStudent(input, context = {}) {
      try {
        await connectDb();
        const created = await repository.create({
          fullName: input.fullName,
          fatherName: input.fatherName,
          normalizedFullName: normalizeText(input.fullName),
          normalizedFatherName: normalizeText(input.fatherName),
        });
        const result = toStudentResponse(created);
        await auditService.record({
          action: "student.created",
          entityType: "student",
          entityId: result.id,
          before: null,
          after: result,
          context,
        });
        return result;
      } catch (error) {
        throw toServiceError(error, STUDENT_ERROR_OPTIONS);
      }
    },

    async updateStudent(studentId, input, context = {}) {
      try {
        await connectDb();
        const existing = await repository.findById(studentId);
        if (!existing) {
          throw studentNotFoundError();
        }

        const fullName = input.fullName ?? existing.fullName;
        const fatherName = input.fatherName ?? existing.fatherName;

        const updated = await repository.updateById(studentId, {
          fullName,
          fatherName,
          normalizedFullName: normalizeText(fullName),
          normalizedFatherName: normalizeText(fatherName),
        });

        if (!updated) {
          throw studentNotFoundError();
        }

        const result = toStudentResponse(updated);
        await auditService.record({
          action: "student.updated",
          entityType: "student",
          entityId: result.id,
          before: toStudentResponse(existing),
          after: result,
          context,
        });
        return result;
      } catch (error) {
        throw toServiceError(error, STUDENT_ERROR_OPTIONS);
      }
    },

    async deleteStudent(studentId, context = {}) {
      try {
        await connectDb();
        const certificateCount = await certificateRepository.countByStudentId(studentId);
        if (certificateCount > 0) {
          throw new AppError(
            "Cannot delete this student because certificates already exist for them. Revoke or archive the records instead.",
            HTTP_STATUS.CONFLICT,
            "STUDENT_HAS_CERTIFICATES"
          );
        }

        const deleted = await repository.deleteById(studentId);
        if (!deleted) {
          throw studentNotFoundError();
        }

        const result = { id: deleted._id !== undefined ? String(deleted._id) : String(studentId) };
        await auditService.record({
          action: "student.deleted",
          entityType: "student",
          entityId: result.id,
          before: toStudentResponse(deleted),
          after: null,
          context,
        });
        return result;
      } catch (error) {
        throw toServiceError(error, STUDENT_ERROR_OPTIONS);
      }
    },
  };
}
