import { connectToDatabase } from "../../../config/database.js";
import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { createCourseRepository } from "../repositories/course.repository.js";
import { normalizeDisplayText } from "../utils/normalize-student-data.js";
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
    isActive: course.isActive !== false,
    createdAt: course.createdAt,
    updatedAt: course.updatedAt,
  };
}

function courseNotFoundError() {
  return new AppError("Course not found", HTTP_STATUS.NOT_FOUND, "COURSE_NOT_FOUND");
}

export function createCourseService({
  repository = createCourseRepository(),
  connectDb = connectToDatabase,
} = {}) {
  return {
    async listCourses() {
      try {
        await connectDb();
        const courses = await repository.findAll();
        return (Array.isArray(courses) ? courses : []).map(toCourseResponse);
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

    async createCourse(input) {
      try {
        await connectDb();
        const created = await repository.create(input);
        return toCourseResponse(created);
      } catch (error) {
        throw toServiceError(error, COURSE_ERROR_OPTIONS);
      }
    },

    async updateCourse(courseId, input) {
      try {
        await connectDb();
        const updateData = { ...input };

        if (typeof updateData.name === "string" && updateData.displayName === undefined) {
          updateData.displayName = normalizeDisplayText(updateData.name);
        }

        const updated = await repository.updateById(courseId, updateData);
        if (!updated) {
          throw courseNotFoundError();
        }
        return toCourseResponse(updated);
      } catch (error) {
        throw toServiceError(error, COURSE_ERROR_OPTIONS);
      }
    },

    async deleteCourse(courseId) {
      try {
        await connectDb();
        const deleted = await repository.deleteById(courseId);
        if (!deleted) {
          throw courseNotFoundError();
        }
        return { id: deleted._id !== undefined ? String(deleted._id) : String(courseId) };
      } catch (error) {
        throw toServiceError(error, COURSE_ERROR_OPTIONS);
      }
    },
  };
}
