import { connectToDatabase } from "../../../config/database.js";
import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { createCertificateRepository } from "../certificate.repository.js";
import { createCourseRepository } from "../repositories/course.repository.js";
import { normalizeDisplayText } from "../utils/normalize-student-data.js";
import { buildPaginationMeta, normalizeSearchText, parsePagination } from "../utils/pagination.js";
import { createAuditLogService } from "./audit-log.service.js";
import { toServiceError } from "./service-error.utils.js";

const COURSE_ERROR_OPTIONS = Object.freeze({
  duplicateCode: "COURSE_CONFLICT",
  duplicateMessage: "A course with this name or code already exists",
  validationCode: "INVALID_COURSE_DATA",
  validationMessage: "Course data is invalid",
  castCode: "INVALID_COURSE_ID",
  castMessage: "Invalid course identifier",
  unavailableMessage: "Unable to process course request right now. Please try again later.",
});

function toCourseResponse(course) {
  return {
    id: course._id !== undefined && course._id !== null ? String(course._id) : undefined,
    name: course.name,
    displayName: course.displayName || course.name,
    code: course.code,
    durationMonths: course.durationMonths,
    skills: Array.isArray(course.skills) ? [...course.skills] : [],
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
  };
}

function courseNotFoundError() {
  return new AppError("Course not found", HTTP_STATUS.NOT_FOUND, "COURSE_NOT_FOUND");
}

function filterCourses(items, search) {
  const text = normalizeSearchText(search).toLowerCase();
  if (!text) {
    return items;
  }
  return items.filter((course) =>
    [course?.name, course?.displayName, course?.code].some(
      (value) => typeof value === "string" && value.toLowerCase().includes(text)
    )
  );
}

export function createCourseService({
  repository = createCourseRepository(),
  certificateRepository = createCertificateRepository(),
  auditService = createAuditLogService(),
  connectDb = connectToDatabase,
} = {}) {
  return {
    async listCourses(query = {}) {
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
          const filtered = filterCourses(all, search);
          total = filtered.length;
          items = filtered.slice(skip, skip + limit);
        }

        return {
          courses: (Array.isArray(items) ? items : []).map(toCourseResponse),
          pagination: buildPaginationMeta({ page, limit, total }),
        };
      } catch (error) {
        throw toServiceError(error, COURSE_ERROR_OPTIONS);
      }
    },

    async getCourse(courseId) {
      try {
        await connectDb();
        const course = await repository.findById(courseId);
        if (!course) {
          throw courseNotFoundError();
        }
        return toCourseResponse(course);
      } catch (error) {
        throw toServiceError(error, COURSE_ERROR_OPTIONS);
      }
    },

    async createCourse(input, context = {}) {
      try {
        await connectDb();
        const created = await repository.create(input);
        const result = toCourseResponse(created);
        await auditService.record({
          action: "course.created",
          entityType: "course",
          entityId: result.id,
          before: null,
          after: result,
          context,
        });
        return result;
      } catch (error) {
        throw toServiceError(error, COURSE_ERROR_OPTIONS);
      }
    },

    async updateCourse(courseId, input, context = {}) {
      try {
        await connectDb();
        const existing = await repository.findById(courseId);
        if (!existing) {
          throw courseNotFoundError();
        }

        const updateData = { ...input };

        if (typeof updateData.name === "string" && updateData.displayName === undefined) {
          updateData.displayName = normalizeDisplayText(updateData.name);
        }

        const updated = await repository.updateById(courseId, updateData);
        if (!updated) {
          throw courseNotFoundError();
        }

        const result = toCourseResponse(updated);
        await auditService.record({
          action: "course.updated",
          entityType: "course",
          entityId: result.id,
          before: toCourseResponse(existing),
          after: result,
          context,
        });
        return result;
      } catch (error) {
        throw toServiceError(error, COURSE_ERROR_OPTIONS);
      }
    },

    async deleteCourse(courseId, context = {}) {
      try {
        await connectDb();
        const certificateCount = await certificateRepository.countByCourseId(courseId);
        if (certificateCount > 0) {
          throw new AppError(
            "Cannot delete this course because certificates already exist for it. Revoke or archive it instead.",
            HTTP_STATUS.CONFLICT,
            "COURSE_HAS_CERTIFICATES"
          );
        }

        const deleted = await repository.deleteById(courseId);
        if (!deleted) {
          throw courseNotFoundError();
        }

        const result = { id: deleted._id !== undefined ? String(deleted._id) : String(courseId) };
        await auditService.record({
          action: "course.deleted",
          entityType: "course",
          entityId: result.id,
          before: toCourseResponse(deleted),
          after: null,
          context,
        });
        return result;
      } catch (error) {
        throw toServiceError(error, COURSE_ERROR_OPTIONS);
      }
    },
  };
}
