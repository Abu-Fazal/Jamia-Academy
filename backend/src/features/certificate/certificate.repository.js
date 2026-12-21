import { CERTIFICATE_STATUS, INSTITUTE_SETTINGS_KEY } from "./certificate.constants.js";
import { Certificate } from "./models/certificate.model.js";
import { CertificateStudent } from "./models/certificate-student.model.js";
import { InstituteSettings } from "./models/institute-settings.model.js";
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

const allowedCertificateStatuses = new Set([
  CERTIFICATE_STATUS.ISSUED,
  CERTIFICATE_STATUS.REVOKED,
]);

export function createCertificateRepository({
  StudentModel = Student,
  CertificateModel = Certificate,
  CertificateStudentModel = CertificateStudent,
  InstituteSettingsModel = InstituteSettings,
} = {}) {
  async function loadActiveCertificateContext(studentIds) {
    const [certificates, settings] = await Promise.all([
      studentIds.length
        ? CertificateModel.find({ studentId: studentIds })
            .sort({ issueDate: -1, createdAt: -1 })
            .lean()
        : Promise.resolve([]),
      InstituteSettingsModel.findOne({ key: INSTITUTE_SETTINGS_KEY }).lean(),
    ]);

    return {
      certificates: (certificates || []).filter((certificate) =>
        allowedCertificateStatuses.has(certificate?.status)
      ),
      settings: settings || null,
    };
  }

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

    async findVerificationCertificateContext({ identityFullName, identityFatherName }) {
      const studentDocs = await CertificateStudentModel.find({
        fullName: buildSpaceFlexibleRegex(identityFullName),
        fatherName: buildSpaceFlexibleRegex(identityFatherName),
      })
        .select({ _id: 1 })
        .lean();

      const studentIds = (studentDocs || []).map((doc) => doc._id).filter(Boolean);
      return loadActiveCertificateContext(studentIds);
    },

    async findVerificationCertificatesByIdentity({
      normalizedFullName,
      normalizedFatherName,
      identityFullName,
      identityFatherName,
    }) {
      const exactFilter = {
        normalizedFullName,
        normalizedFatherName,
      };
      let studentDocs = await CertificateStudentModel.find(exactFilter)
        .select({ _id: 1 })
        .lean();

      if (!Array.isArray(studentDocs) || studentDocs.length === 0) {
        const spaceFlexibleFilter = {
          normalizedFullName: buildSpaceFlexibleRegex(identityFullName),
          normalizedFatherName: buildSpaceFlexibleRegex(identityFatherName),
        };
        studentDocs = await CertificateStudentModel.find(spaceFlexibleFilter)
          .select({ _id: 1 })
          .lean();
      }

      const studentIds = (studentDocs || []).map((doc) => doc._id).filter(Boolean);
      return loadActiveCertificateContext(studentIds);
    },
  };
}
