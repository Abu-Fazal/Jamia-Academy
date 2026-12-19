import mongoose from "mongoose";
import {
  COURSE_CODE_PATTERN,
  COURSE_DURATION_LIMITS,
  SKILLS_LIMITS,
} from "../certificate.constants.js";
import {
  normalizeUniqueStringList,
  normalizeUpperText,
} from "../utils/normalize-certificate-data.js";
import { normalizeDisplayText } from "../utils/normalize-student-data.js";

const courseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    displayName: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      match: [COURSE_CODE_PATTERN, "Course code must be 2 to 12 uppercase letters or digits"],
    },
    durationMonths: {
      type: Number,
      required: true,
      min: COURSE_DURATION_LIMITS.MIN_MONTHS,
      max: COURSE_DURATION_LIMITS.MAX_MONTHS,
      validate: {
        validator: Number.isInteger,
        message: "Course duration must be a whole number of months",
      },
    },
    skills: {
      type: [String],
      default: [],
      validate: {
        validator(values) {
          return (
            Array.isArray(values) &&
            values.length >= SKILLS_LIMITS.MIN &&
            values.length <= SKILLS_LIMITS.MAX &&
            values.every(
              (value) =>
                typeof value === "string" &&
                value.length > 0 &&
                value.length <= SKILLS_LIMITS.MAX_LENGTH
            )
          );
        },
        message: `Course skills must contain 1 to ${SKILLS_LIMITS.MAX} items of up to ${SKILLS_LIMITS.MAX_LENGTH} characters`,
      },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    collection: "courses",
    timestamps: true,
    versionKey: false,
    autoIndex: false,
  }
);

courseSchema.pre("validate", function normalizeCourseFields() {
  if (typeof this.name === "string") {
    this.name = normalizeUpperText(this.name);
  }

  if (typeof this.code === "string") {
    this.code = normalizeUpperText(this.code);
  }

  if (typeof this.displayName === "string" && this.displayName.trim().length > 0) {
    this.displayName = normalizeDisplayText(this.displayName);
  } else if (this.name) {
    this.displayName = normalizeDisplayText(this.name);
  }

  if (Array.isArray(this.skills)) {
    this.skills = normalizeUniqueStringList(this.skills);
  }
});

courseSchema.index({ code: 1 }, { unique: true, name: "uniq_course_code" });
courseSchema.index(
  { name: 1 },
  {
    unique: true,
    name: "uniq_course_name_ci",
    collation: { locale: "en", strength: 2 },
  }
);
courseSchema.index({ isActive: 1, name: 1 }, { name: "idx_course_active_name" });

export const Course = mongoose.models.Course || mongoose.model("Course", courseSchema);
