import { connectToDatabase } from "../../../config/database.js";
import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { createStudentRepository } from "../repositories/student.repository.js";
import { normalizeText } from "../utils/normalize-student-data.js";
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

export function createStudentService({
  repository = createStudentRepository(),
  connectDb = connectToDatabase,
} = {}) {
  return {
    async listStudents() {
      try {
        await connectDb();
        const students = await repository.findAll();
        return (Array.isArray(students) ? students : []).map(toStudentResponse);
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

    async createStudent(input) {
      try {
        await connectDb();
        const created = await repository.create({
          fullName: input.fullName,
          fatherName: input.fatherName,
          normalizedFullName: normalizeText(input.fullName),
          normalizedFatherName: normalizeText(input.fatherName),
        });
        return toStudentResponse(created);
      } catch (error) {
        throw toServiceError(error, STUDENT_ERROR_OPTIONS);
      }
    },

    async updateStudent(studentId, input) {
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
        return toStudentResponse(updated);
      } catch (error) {
        throw toServiceError(error, STUDENT_ERROR_OPTIONS);
      }
    },

    async deleteStudent(studentId) {
      try {
        await connectDb();
        const deleted = await repository.deleteById(studentId);
        if (!deleted) {
          throw studentNotFoundError();
        }
        return { id: deleted._id !== undefined ? String(deleted._id) : String(studentId) };
      } catch (error) {
        throw toServiceError(error, STUDENT_ERROR_OPTIONS);
      }
    },
  };
}
