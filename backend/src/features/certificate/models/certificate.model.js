import mongoose from "mongoose";
import {
  CERTIFICATE_NO_PATTERN,
  CERTIFICATE_STATUS,
  CERTIFICATE_STATUS_VALUES,
  COURSE_DURATION_LIMITS,
  GRADE_PATTERN,
  REGISTRATION_NO_PATTERN,
  SKILLS_LIMITS,
  VERIFY_TOKEN_PATTERN,
} from "../certificate.constants.js";
import {
  normalizeUniqueStringList,
  normalizeUpperText,
} from "../utils/normalize-certificate-data.js";
import { normalizeDisplayText } from "../utils/normalize-student-data.js";

const ISSUED_ONLY_FIELDS = [
  ["certificateNo", "Certificate number is required for an issued or revoked certificate"],
  ["courseNameSnapshot", "Course name snapshot is required for an issued or revoked certificate"],
  ["durationMonthsSnapshot", "Duration snapshot is required for an issued or revoked certificate"],
  ["skillsSnapshot", "Skills snapshot is required for an issued or revoked certificate"],
  ["grade", "Grade is required for an issued or revoked certificate"],
  ["courseStartDate", "Course start date is required for an issued or revoked certificate"],
  ["courseEndDate", "Course end date is required for an issued or revoked certificate"],
  ["issueDate", "Issue date is required for an issued or revoked certificate"],
  ["verifyToken", "Verification token is required for an issued or revoked certificate"],
];

function isMissingValue(value) {
  return (
    value === undefined ||
    value === null ||
    value === "" ||
    (Array.isArray(value) && value.length === 0)
  );
}

const certificateSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CertificateStudent",
      required: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Course",
      required: true,
    },
    certificateNo: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 40,
      match: [CERTIFICATE_NO_PATTERN, "Enter a valid certificate number"],
    },
    registrationNo: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
      match: [REGISTRATION_NO_PATTERN, "Enter a valid registration number"],
    },
    fullNameSnapshot: {
      type: String,
      trim: true,
      maxlength: 60,
    },
    fatherNameSnapshot: {
      type: String,
      trim: true,
      maxlength: 60,
    },
    courseNameSnapshot: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    durationMonthsSnapshot: {
      type: Number,
      min: COURSE_DURATION_LIMITS.MIN_MONTHS,
      max: COURSE_DURATION_LIMITS.MAX_MONTHS,
      validate: {
        validator: Number.isInteger,
        message: "Course duration snapshot must be a whole number of months",
      },
    },
    skillsSnapshot: {
      type: [String],
      default: [],
      validate: {
        validator(values) {
          return (
            Array.isArray(values) &&
            values.length <= SKILLS_LIMITS.MAX &&
            values.every(
              (value) =>
                typeof value === "string" &&
                value.length > 0 &&
                value.length <= SKILLS_LIMITS.MAX_LENGTH
            )
          );
        },
        message: `Skills snapshot must contain at most ${SKILLS_LIMITS.MAX} items of up to ${SKILLS_LIMITS.MAX_LENGTH} characters`,
      },
    },
    grade: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 10,
      match: [GRADE_PATTERN, "Enter a valid grade"],
    },
    courseStartDate: {
      type: Date,
    },
    courseEndDate: {
      type: Date,
    },
    issueDate: {
      type: Date,
    },
    verifyToken: {
      type: String,
      trim: true,
      maxlength: 128,
      match: [VERIFY_TOKEN_PATTERN, "Enter a valid verification token"],
    },
    status: {
      type: String,
      required: true,
      enum: CERTIFICATE_STATUS_VALUES,
      default: CERTIFICATE_STATUS.ISSUED,
    },
    revokedAt: {
      type: Date,
    },
    revocationReason: {
      type: String,
      trim: true,
      maxlength: 300,
    },
  },
  {
    collection: "certificates",
    timestamps: true,
    versionKey: false,
    autoIndex: false,
  }
);

certificateSchema.pre("validate", function normalizeAndValidateCertificate() {
  if (typeof this.certificateNo === "string") {
    this.certificateNo = normalizeUpperText(this.certificateNo);
  }

  if (typeof this.registrationNo === "string") {
    this.registrationNo = normalizeUpperText(this.registrationNo);
  }

  if (typeof this.fullNameSnapshot === "string") {
    this.fullNameSnapshot = normalizeDisplayText(this.fullNameSnapshot);
  }

  if (typeof this.fatherNameSnapshot === "string") {
    this.fatherNameSnapshot = normalizeDisplayText(this.fatherNameSnapshot);
  }

  if (typeof this.courseNameSnapshot === "string") {
    this.courseNameSnapshot = normalizeDisplayText(this.courseNameSnapshot);
  }

  if (typeof this.grade === "string") {
    this.grade = normalizeUpperText(this.grade);
  }

  if (typeof this.verifyToken === "string") {
    this.verifyToken = normalizeDisplayText(this.verifyToken);
  }

  if (Array.isArray(this.skillsSnapshot)) {
    this.skillsSnapshot = normalizeUniqueStringList(this.skillsSnapshot);
  }

  const requiresIssuedFields =
    this.status === CERTIFICATE_STATUS.ISSUED || this.status === CERTIFICATE_STATUS.REVOKED;

  if (requiresIssuedFields) {
    for (const [field, message] of ISSUED_ONLY_FIELDS) {
      if (isMissingValue(this[field])) {
        this.invalidate(field, message);
      }
    }
  }

  if (this.status === CERTIFICATE_STATUS.REVOKED && !this.revokedAt) {
    this.invalidate("revokedAt", "Revocation date is required when certificate status is revoked");
  }

  if (
    this.courseStartDate &&
    this.courseEndDate &&
    this.courseEndDate.getTime() <= this.courseStartDate.getTime()
  ) {
    this.invalidate("courseEndDate", "Course end date must be after course start date");
  }

  if (
    this.courseEndDate &&
    this.issueDate &&
    this.issueDate.getTime() < this.courseEndDate.getTime()
  ) {
    this.invalidate("issueDate", "Issue date cannot be before the course end date");
  }
});

certificateSchema.index(
  { certificateNo: 1 },
  {
    unique: true,
    name: "uniq_certificate_no",
    partialFilterExpression: { certificateNo: { $type: "string" } },
  }
);
certificateSchema.index(
  { verifyToken: 1 },
  {
    unique: true,
    name: "uniq_certificate_verify_token",
    partialFilterExpression: { verifyToken: { $type: "string" } },
  }
);
certificateSchema.index(
  { studentId: 1, courseId: 1, issueDate: -1 },
  { name: "idx_certificate_student_course" }
);
certificateSchema.index(
  { studentId: 1, courseId: 1 },
  {
    unique: true,
    name: "uniq_issued_certificate_student_course",
    partialFilterExpression: { status: CERTIFICATE_STATUS.ISSUED },
  }
);
certificateSchema.index({ courseId: 1, issueDate: -1 }, { name: "idx_certificate_course_issue" });
certificateSchema.index({ status: 1, issueDate: -1 }, { name: "idx_certificate_status_issue" });

export const Certificate =
  mongoose.models.Certificate || mongoose.model("Certificate", certificateSchema);
