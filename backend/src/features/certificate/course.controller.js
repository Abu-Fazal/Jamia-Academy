import { HTTP_STATUS } from "../../shared/constants/http-status.js";
import { buildAuditContext } from "./services/audit-log.service.js";
import { createCourseService } from "./services/course.service.js";
import {
  validateCreateCourseInput,
  validateUpdateCourseInput,
} from "./validators/course.validation.js";

export function createCourseController({ service = createCourseService() } = {}) {
  return {
    async listCourses(req, res) {
      const { courses, pagination } = await service.listCourses(req.query);
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Courses fetched successfully",
        data: { courses, pagination },
      });
    },

    async getCourse(req, res) {
      const course = await service.getCourse(req.params.id);
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Course fetched successfully",
        data: { course },
      });
    },

    async createCourse(req, res) {
      const input = validateCreateCourseInput(req.body);
      const course = await service.createCourse(input, buildAuditContext(req));
      res.status(HTTP_STATUS.CREATED).json({
        success: true,
        message: "Course created successfully",
        data: { course },
      });
    },

    async updateCourse(req, res) {
      const input = validateUpdateCourseInput(req.body);
      const course = await service.updateCourse(
        req.params.id,
        input,
        buildAuditContext(req)
      );
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Course updated successfully",
        data: { course },
      });
    },

    async deleteCourse(req, res) {
      const deleted = await service.deleteCourse(req.params.id, buildAuditContext(req));
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Course deleted successfully",
        data: deleted,
      });
    },
  };
}
