import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    admin: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      default: "unknown",
    },
    adminRole: {
      type: String,
      trim: true,
      maxlength: 40,
      default: null,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    entityType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    entityId: {
      type: String,
      trim: true,
      maxlength: 120,
      default: null,
    },
    before: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    after: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    ipAddress: {
      type: String,
      trim: true,
      maxlength: 80,
      default: null,
    },
    userAgent: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
  },
  {
    collection: "audit_logs",
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
    autoIndex: false,
  }
);

auditLogSchema.index({ createdAt: -1 }, { name: "idx_audit_log_created" });
auditLogSchema.index(
  { entityType: 1, entityId: 1, createdAt: -1 },
  { name: "idx_audit_log_entity" }
);
auditLogSchema.index({ action: 1, createdAt: -1 }, { name: "idx_audit_log_action" });

export const AuditLog =
  mongoose.models.AuditLog || mongoose.model("AuditLog", auditLogSchema);
