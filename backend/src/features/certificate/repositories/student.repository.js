import { CertificateStudent } from "../models/certificate-student.model.js";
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
    $or: [
      { fullName: pattern },
      { fatherName: pattern },
      { normalizedFullName: pattern },
      { normalizedFatherName: pattern },
    ],
  };
}

export function createStudentRepository({ StudentModel = CertificateStudent } = {}) {
  return {
    async findById(studentId, options = {}) {
      const query = StudentModel.findById(studentId);
      if (options?.session) {
        query.session(options.session);
      }
      return query.lean();
    },

    async findAll() {
      return StudentModel.find({}).sort({ fullName: 1 }).lean();
    },

    async findPaginated({ skip = 0, limit = 20, search = "" } = {}) {
      const filter = buildSearchFilter(search);
      const [items, total] = await Promise.all([
        StudentModel.find(filter)
          .sort({ fullName: 1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        StudentModel.countDocuments(filter),
      ]);
      return { items: Array.isArray(items) ? items : [], total: Number(total) || 0 };
    },

    async create(studentData, options = {}) {
      const created = await StudentModel.create(
        options?.session ? [studentData, { session: options.session }] : studentData
      );
      return toPlain(Array.isArray(created) ? created[0] : created);
    },

    async updateById(studentId, updateData) {
      return StudentModel.findByIdAndUpdate(studentId, updateData, {
        new: true,
        runValidators: true,
      }).lean();
    },

    async deleteById(studentId, options = {}) {
      const query = StudentModel.findByIdAndDelete(studentId);
      if (options?.session) {
        query.session(options.session);
      }
      return query.lean();
    },
  };
}
