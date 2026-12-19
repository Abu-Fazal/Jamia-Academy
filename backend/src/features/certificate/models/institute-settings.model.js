import mongoose from "mongoose";
import {
  CERTIFICATE_PREFIX_PATTERN,
  DEFAULT_VERIFICATION_BASE_URL,
  INSTITUTE_SETTINGS_KEY,
  REGISTRATION_NO_PATTERN,
} from "../certificate.constants.js";
import { normalizeUpperText } from "../utils/normalize-certificate-data.js";
import { normalizeDisplayText } from "../utils/normalize-student-data.js";

function isValidHttpUrl(value) {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      url.username.length === 0 &&
      url.password.length === 0
    );
  } catch {
    return false;
  }
}

const instituteSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 40,
      default: INSTITUTE_SETTINGS_KEY,
    },
    registrationNo: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
      match: [REGISTRATION_NO_PATTERN, "Enter a valid registration number"],
    },
    certificatePrefix: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 8,
      match: [CERTIFICATE_PREFIX_PATTERN, "Certificate prefix must be 2 to 8 letters"],
    },
    verificationBaseUrl: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
      default: DEFAULT_VERIFICATION_BASE_URL,
      validate: {
        validator: isValidHttpUrl,
        message: "Enter a valid HTTP or HTTPS verification URL",
      },
    },
  },
  {
    collection: "instituteSettings",
    timestamps: true,
    versionKey: false,
    autoIndex: false,
  }
);

instituteSettingsSchema.pre("validate", function normalizeInstituteSettings() {
  if (typeof this.key === "string") {
    this.key = normalizeDisplayText(this.key).toLowerCase();
  }

  if (typeof this.registrationNo === "string") {
    this.registrationNo = normalizeUpperText(this.registrationNo);
  }

  if (typeof this.certificatePrefix === "string") {
    this.certificatePrefix = normalizeUpperText(this.certificatePrefix);
  }

  if (typeof this.verificationBaseUrl === "string") {
    this.verificationBaseUrl = normalizeDisplayText(this.verificationBaseUrl);
  }
});

instituteSettingsSchema.index({ key: 1 }, { unique: true, name: "uniq_institute_settings_key" });

export const InstituteSettings =
  mongoose.models.InstituteSettings || mongoose.model("InstituteSettings", instituteSettingsSchema);
