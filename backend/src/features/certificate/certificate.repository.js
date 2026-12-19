import { CERTIFICATE_STATUS } from "./certificate.constants.js";
import { Certificate } from "./models/certificate.model.js";
import { Student } from "./models/student.model.js";

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildSpaceFlexibleRegex(identityKey) {
  // Identity key has no spaces and is lowercase. Joining every character with
  // `\s*` lets the query match stored names with any casing and any spacing,
  // including names where the user typed no space at all (e.g. rahulkumar).
  const chars = identityKey.split("").map(escapeRegex);
  return new RegExp(`^\\s*${chars.join("\\s*")}\\s*$`, "i");
}

const PUBLIC_PROJECTION = {
  _id: 0,
  NAME: 1,
  "FATHER/GUARDIAN": 1,
  COURSE: 1,
};

export function createCertificateRepository({
  StudentModel = Student,
  CertificateModel = Certificate,
} = {}) {
  return {
    async createCertificate(certificateData) {
      const created = await CertificateModel.create(certificateData);
      return typeof created?.toObject === "function" ? created.toObject() : created;
    },

    async findById(certificateId) {
      return CertificateModel.findById(certificateId).lean();
    },

    async findAll() {
      return CertificateModel.find({}).sort({ issueDate: -1, createdAt: -1 }).lean();
    },

    async findByVerifyToken(verifyToken) {
      return CertificateModel.findOne({ verifyToken }).lean();
    },

    async revokeById(certificateId, revokeData) {
      const setData = {
        status: CERTIFICATE_STATUS.REVOKED,
        revokedAt: revokeData.revokedAt,
      };

      if (revokeData.revocationReason !== undefined) {
        setData.revocationReason = revokeData.revocationReason;
      }

      return CertificateModel.findOneAndUpdate(
        { _id: certificateId, status: CERTIFICATE_STATUS.ISSUED },
        { $set: setData },
        { new: true, runValidators: true }
      ).lean();
    },

    async findStudentsByIdentity({ identityFullName, identityFatherName }) {
      const docs = await StudentModel.find({
        NAME: buildSpaceFlexibleRegex(identityFullName),
        "FATHER/GUARDIAN": buildSpaceFlexibleRegex(identityFatherName),
      })
        .select(PUBLIC_PROJECTION)
        .lean();

      return docs.map((doc) => ({
        fullName: doc.NAME,
        fatherName: doc["FATHER/GUARDIAN"],
        courses: [{ name: String(doc.COURSE ?? "").trim() }],
      }));
    },
  };
}
