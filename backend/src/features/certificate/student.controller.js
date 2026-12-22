import { HTTP_STATUS } from "../../shared/constants/http-status.js";
import { buildAuditContext } from "./services/audit-log.service.js";
import { createStudentService } from "./services/student.service.js";
import {
  validateCreateStudentInput,
  validateUpdateStudentInput,
} from "./validators/student.validation.js";

export function createStudentController({ service = createStudentService() } = {}) {
  return {
    async listStudents(req, res) {
      const { students, pagination } = await service.listStudents(req.query);
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Students fetched successfully",
        data: { students, pagination },
      });
    },

    async getStudent(req, res) {
      const student = await service.getStudent(req.params.id);
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Student fetched successfully",
        data: { student },
      });
    },

    async createStudent(req, res) {
      const input = validateCreateStudentInput(req.body);
      const student = await service.createStudent(input, buildAuditContext(req));
      res.status(HTTP_STATUS.CREATED).json({
        success: true,
        message: "Student created successfully",
        data: { student },
      });
    },

    async updateStudent(req, res) {
      const input = validateUpdateStudentInput(req.body);
      const student = await service.updateStudent(
        req.params.id,
        input,
        buildAuditContext(req)
      );
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Student updated successfully",
        data: { student },
      });
    },

    async deleteStudent(req, res) {
      const deleted = await service.deleteStudent(req.params.id, buildAuditContext(req));
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Student deleted successfully",
        data: deleted,
      });
    },
  };
}
