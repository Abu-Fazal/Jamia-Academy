import mongoose from "mongoose";

const rateLimitHitSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
    },
    count: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    resetAt: {
      type: Date,
      required: true,
    },
  },
  {
    collection: "rate_limit_hits",
    timestamps: false,
    versionKey: false,
    autoIndex: false,
  }
);

rateLimitHitSchema.index(
  { resetAt: 1 },
  { name: "idx_rate_limit_reset_ttl", expireAfterSeconds: 0 }
);

export const RateLimitHit =
  mongoose.models.RateLimitHit || mongoose.model("RateLimitHit", rateLimitHitSchema);
