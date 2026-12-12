import { Student } from "./models/student.model.js";

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildExactFlexibleRegex(text) {
  const tokens = text.trim().split(/\s+/).filter(Boolean).map(escapeRegex);
  // Joins tokens with `\s*` so casing and extra or missing spaces are all valid.
  return new RegExp(`^\\s*${tokens.join("\\s*")}\\s*$`, "i");
}

const PUBLIC_PROJECTION = {
  _id: 0,
  fullName: 1,
  fatherName: 1,
  normalizedFullName: 1,
  normalizedFatherName: 1,
  courses: 1,
};

export function createCertificateRepository({ StudentModel = Student } = {}) {
  return {
    async findStudentsByIdentity({
      fullName,
      fatherName,
      normalizedFullName,
      normalizedFatherName,
    }) {
      const fullNameRegex = buildExactFlexibleRegex(fullName);
      const fatherNameRegex = buildExactFlexibleRegex(fatherName);

      return StudentModel.find({
        $or: [
          { normalizedFullName, normalizedFatherName },
          { fullName: fullNameRegex, fatherName: fatherNameRegex },
        ],
      })
        .select(PUBLIC_PROJECTION)
        .lean();
    },
  };
}
