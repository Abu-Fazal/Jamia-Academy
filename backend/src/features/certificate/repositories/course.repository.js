import { Course } from "../models/course.model.js";
import { escapeSearchRegex, normalizeSearchText } from "../utils/pagination.js";

function toPlain(doc) {
  if (!doc) {
    return null;
  }
  return typeof doc.toObject === "function" ? doc.toObject() : doc;
}

function buildSearchFilter(search) {
  const text = normalizeSearchText(search);
  if (!text) {
    return {};
  }
  const pattern = new RegExp(escapeSearchRegex(text), "i");
  return {
    $or: [{ name: pattern }, { displayName: pattern }, { code: pattern }],
  };
}

export function createCourseRepository({ CourseModel = Course } = {}) {
  return {
    async findById(courseId, options = {}) {
      const query = CourseModel.findById(courseId);
      if (options?.session) {
        query.session(options.session);
      }
      return query.lean();
    },

    async findAll() {
      return CourseModel.find({}).sort({ name: 1 }).lean();
    },

    async findPaginated({ skip = 0, limit = 20, search = "" } = {}) {
      const filter = buildSearchFilter(search);
      const [items, total] = await Promise.all([
        CourseModel.find(filter)
          .sort({ name: 1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        CourseModel.countDocuments(filter),
      ]);
      return { items: Array.isArray(items) ? items : [], total: Number(total) || 0 };
    },

    async create(courseData, options = {}) {
      const created = await CourseModel.create(
        options?.session ? [courseData, { session: options.session }] : courseData
      );
      return toPlain(Array.isArray(created) ? created[0] : created);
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
