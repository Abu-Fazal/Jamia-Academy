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

import { escapeSearchRegex, normalizeSearchText } from "./utils/pagination.js";

const allowedCertificateStatuses = new Set([
  CERTIFICATE_STATUS.ISSUED,
  CERTIFICATE_STATUS.REVOKED,
]);

function buildCertificateSearchFilter({ search = "", status = "" } = {}) {
  const filter = {};
  if (typeof status === "string" && allowedCertificateStatuses.has(status.trim())) {
    filter.status = status.trim();
  }
  const text = normalizeSearchText(search);
  if (text) {
    const pattern = new RegExp(escapeSearchRegex(text), "i");
    filter.$or = [
      { certificateNo: pattern },
      { registrationNo: pattern },
      { fullNameSnapshot: pattern },
      { fatherNameSnapshot: pattern },
      { courseNameSnapshot: pattern },
    ];
  }
  return filter;
}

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
    async createCertificate(certificateData, options = {}) {
      const created = await CertificateModel.create(
        options?.session ? [certificateData, { session: options.session }] : certificateData
      );
      const document = Array.isArray(created) ? created[0] : created;
      return typeof document?.toObject === "function" ? document.toObject() : document;
    },

    async findById(certificateId, options = {}) {
      const query = CertificateModel.findById(certificateId);
      if (options?.session) {
        query.session(options.session);
      }
      return query.lean();
    },

    async findAll() {
      return CertificateModel.find({}).sort({ issueDate: -1, createdAt: -1 }).lean();
    },

    async findPaginated({ skip = 0, limit = 20, search = "", status = "" } = {}) {
      const filter = buildCertificateSearchFilter({ search, status });
      const [items, total] = await Promise.all([
        CertificateModel.find(filter)
          .sort({ issueDate: -1, createdAt: -1 })
          .skip(skip)
          .limit(limit)
          .lean(),
        CertificateModel.countDocuments(filter),
      ]);
      return { items: Array.isArray(items) ? items : [], total: Number(total) || 0 };
    },

    async findByVerifyToken(verifyToken) {
      return CertificateModel.findOne({ verifyToken }).lean();
    },

    async findByCertificateNo(certificateNo) {
      return CertificateModel.findOne({ certificateNo }).lean();
    },

    async deleteById(certificateId, options = {}) {
      const query = CertificateModel.findByIdAndDelete(certificateId);
      if (options?.session) {
        query.session(options.session);
      }
      return query.lean();
    },

    async countByStudentId(studentId) {
      return CertificateModel.countDocuments({ studentId });
    },

    async countByCourseId(courseId) {
      return CertificateModel.countDocuments({ courseId });
    },

    async findIssuedByStudentAndCourse(studentId, courseId) {
      return CertificateModel.findOne({
        studentId,
        courseId,
        status: CERTIFICATE_STATUS.ISSUED,
      }).lean();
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
        identityFullName,
        identityFatherName,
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
      // Both lookups are covered by compound indexes on certificate_students:
      // normalized names handle extra spacing, identity keys handle missing spaces.
      let studentDocs = await CertificateStudentModel.find({
        normalizedFullName,
        normalizedFatherName,
      })
        .select({ _id: 1 })
        .lean();

      if (!Array.isArray(studentDocs) || studentDocs.length === 0) {
        studentDocs = await CertificateStudentModel.find({
          identityFullName,
          identityFatherName,
        })
          .select({ _id: 1 })
          .lean();
      }

      const studentIds = (studentDocs || []).map((doc) => doc._id).filter(Boolean);
      return loadActiveCertificateContext(studentIds);
    },
  };
}
