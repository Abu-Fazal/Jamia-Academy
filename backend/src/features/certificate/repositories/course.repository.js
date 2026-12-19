import { Course } from "../models/course.model.js";

export function createCourseRepository({ CourseModel = Course } = {}) {
  return {
    async findById(courseId) {
      return CourseModel.findById(courseId).lean();
    },
  };
}
