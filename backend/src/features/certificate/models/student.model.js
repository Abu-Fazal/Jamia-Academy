import mongoose from "mongoose";

const courseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    normalizedName: {
      type: String,
      trim: true,
      lowercase: true,
    },
    completedAt: {
      type: String,
      trim: true,
      default: null,
    },
  },
  { _id: false }
);

const studentSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    fatherName: {
      type: String,
      required: true,
      trim: true,
    },
    normalizedFullName: {
      type: String,
      trim: true,
      lowercase: true,
    },
    normalizedFatherName: {
      type: String,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      trim: true,
      default: null,
    },
    courses: {
      type: [courseSchema],
      default: [],
    },
  },
  {
    collection: "students",
    timestamps: true,
    versionKey: false,
    autoIndex: false,
  }
);

studentSchema.index({ normalizedFullName: 1, normalizedFatherName: 1 });
studentSchema.index({ fullName: 1, fatherName: 1 });

export const Student = mongoose.models.Student || mongoose.model("Student", studentSchema);
