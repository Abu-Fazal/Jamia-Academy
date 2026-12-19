import { CertificateStudent } from "../models/certificate-student.model.js";

function toPlain(doc) {
  if (!doc) {
    return null;
  }
  return typeof doc.toObject === "function" ? doc.toObject() : doc;
}

export function createStudentRepository({ StudentModel = CertificateStudent } = {}) {
  return {
    async findById(studentId) {
      return StudentModel.findById(studentId).lean();
    },

    async findAll() {
      return StudentModel.find({}).sort({ fullName: 1 }).lean();
    },

    async create(studentData) {
      const created = await StudentModel.create(studentData);
      return toPlain(created);
    },

    async updateById(studentId, updateData) {
      return StudentModel.findByIdAndUpdate(studentId, updateData, {
        new: true,
        runValidators: true,
      }).lean();
    },

    async deleteById(studentId) {
      return StudentModel.findByIdAndDelete(studentId).lean();
    },
  };
}
