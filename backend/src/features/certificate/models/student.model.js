import mongoose from "mongoose";

// The production `students` collection stores three uppercase fields only:
// NAME, FATHER/GUARDIAN, and COURSE (a single course name string).
const studentSchema = new mongoose.Schema(
  {
    NAME: {
      type: String,
      required: true,
      trim: true,
    },
    "FATHER/GUARDIAN": {
      type: String,
      required: true,
      trim: true,
    },
    COURSE: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    collection: "students",
    versionKey: false,
    autoIndex: false,
  }
);

export const Student = mongoose.models.Student || mongoose.model("Student", studentSchema);
