import { Course } from "../models/course.model.js";

function toPlain(doc) {
  if (!doc) {
    return null;
  }
  return typeof doc.toObject === "function" ? doc.toObject() : doc;
}

export function createCourseRepository({ CourseModel = Course } = {}) {
  return {
    async findById(courseId) {
      return CourseModel.findById(courseId).lean();
    },

    async findAll() {
      return CourseModel.find({}).sort({ name: 1 }).lean();
    },

    async create(courseData) {
      const created = await CourseModel.create(courseData);
      return toPlain(created);
    },

    async updateById(courseId, updateData) {
      return CourseModel.findByIdAndUpdate(courseId, updateData, {
        new: true,
        runValidators: true,
      }).lean();
    },

    async deleteById(courseId) {
      return CourseModel.findByIdAndDelete(courseId).lean();
    },
  };
}
