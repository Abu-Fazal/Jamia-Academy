import mongoose from "mongoose";
import { normalizeUpperText } from "../utils/normalize-certificate-data.js";

const certificateCounterSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 64,
    },
    sequence: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "Certificate counter sequence must be a whole number",
      },
    },
  },
  {
    collection: "certificateCounters",
    timestamps: true,
    versionKey: false,
    autoIndex: false,
  }
);

certificateCounterSchema.pre("validate", function normalizeCounterKey() {
  if (typeof this._id === "string") {
    this._id = normalizeUpperText(this._id);
  }
});

export const CertificateCounter =
  mongoose.models.CertificateCounter ||
  mongoose.model("CertificateCounter", certificateCounterSchema);
