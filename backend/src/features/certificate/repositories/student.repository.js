import { CertificateStudent } from "../models/certificate-student.model.js";

export function createStudentRepository({ StudentModel = CertificateStudent } = {}) {
  return {
    async findById(studentId) {
      return StudentModel.findById(studentId).lean();
    },
  };
}
