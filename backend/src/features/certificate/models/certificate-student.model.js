import mongoose from "mongoose";
import { NAME_PATTERN } from "../certificate.constants.js";
import { normalizeDisplayText, normalizeText } from "../utils/normalize-student-data.js";

const certificateStudentSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
      match: [NAME_PATTERN, "Enter a valid full name"],
    },
    fatherName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
      match: [NAME_PATTERN, "Enter a valid father's name"],
    },
    normalizedFullName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    normalizedFatherName: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
  },
  {
    collection: "certificate_students",
    timestamps: true,
    versionKey: false,
    autoIndex: false,
  }
);

certificateStudentSchema.pre("validate", function normalizeStudentFields() {
  if (typeof this.fullName === "string") {
    this.fullName = normalizeDisplayText(this.fullName);
    this.normalizedFullName = normalizeText(this.fullName);
  }

  if (typeof this.fatherName === "string") {
    this.fatherName = normalizeDisplayText(this.fatherName);
    this.normalizedFatherName = normalizeText(this.fatherName);
  }
});

certificateStudentSchema.index(
  { normalizedFullName: 1, normalizedFatherName: 1 },
  { name: "idx_certificate_student_identity" }
);

export const CertificateStudent =
  mongoose.models.CertificateStudent ||
  mongoose.model("CertificateStudent", certificateStudentSchema);
