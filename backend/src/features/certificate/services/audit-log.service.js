import { connectToDatabase } from "../../../config/database.js";
import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { logger } from "../../../shared/utils/logger.js";
import { AuditLog } from "../models/audit-log.model.js";
import {
  buildPaginationMeta,
  escapeSearchRegex,
  normalizeSearchText,
  parsePagination,
} from "../utils/pagination.js";

function toAuditLogResponse(log) {
  return {
    id: log._id !== undefined && log._id !== null ? String(log._id) : undefined,
    admin: log.admin,
    adminRole: log.adminRole ?? null,
    action: log.action,
    entityType: log.entityType,
    entityId: log.entityId ?? null,
    before: log.before ?? null,
    after: log.after ?? null,
    ipAddress: log.ipAddress ?? null,
    userAgent: log.userAgent ?? null,
    createdAt: log.createdAt ?? null,
  };
}

function buildListFilter({ action, entityType, entityId, search } = {}) {
  const filter = {};

  if (typeof action === "string" && action.trim().length > 0) {
    filter.action = action.trim();
  }
  if (typeof entityType === "string" && entityType.trim().length > 0) {
    filter.entityType = entityType.trim();
  }
  if (typeof entityId === "string" && entityId.trim().length > 0) {
    filter.entityId = entityId.trim();
  }

  const text = normalizeSearchText(search);
  if (text) {
    const pattern = new RegExp(escapeSearchRegex(text), "i");
    filter.$or = [
      { admin: pattern },
      { action: pattern },
      { entityType: pattern },
      { entityId: pattern },
    ];
  }

  return filter;
}

export function buildAuditContext(req = {}) {
  const admin = typeof req.admin?.sub === "string" && req.admin.sub.trim().length > 0
    ? req.admin.sub.trim()
    : "unknown";
  const adminRole = typeof req.admin?.role === "string" ? req.admin.role : null;
  const ipAddress =
    typeof req.ip === "string" && req.ip.length > 0
      ? req.ip
      : req.socket?.remoteAddress || null;
  const userAgent =
    typeof req.get === "function"
      ? req.get("user-agent")
      : req.headers?.["user-agent"] || null;

  return {
    admin,
    adminRole,
    ipAddress,
    userAgent: typeof userAgent === "string" ? userAgent : null,
  };
}

export function createAuditLogService({
  model = AuditLog,
  connectDb = connectToDatabase,
  log = logger,
} = {}) {
  return {
    async record({
      action,
      entityType,
      entityId = null,
      before = null,
      after = null,
      context = {},
    } = {}) {
      if (
        typeof action !== "string" ||
        action.trim().length === 0 ||
        typeof entityType !== "string" ||
        entityType.trim().length === 0
      ) {
        return null;
      }

      try {
        await connectDb();
        const created = await model.create({
          admin:
            typeof context.admin === "string" && context.admin.trim().length > 0
              ? context.admin.trim()
              : "unknown",
          adminRole:
            typeof context.adminRole === "string" ? context.adminRole : null,
          action: action.trim(),
          entityType: entityType.trim(),
          entityId: entityId !== null && entityId !== undefined ? String(entityId) : null,
          before: before ?? null,
          after: after ?? null,
          ipAddress:
            typeof context.ipAddress === "string" ? context.ipAddress : null,
          userAgent:
            typeof context.userAgent === "string"
              ? context.userAgent.slice(0, 500)
              : null,
        });

        return toAuditLogResponse(
          typeof created?.toObject === "function" ? created.toObject() : created
        );
      } catch (error) {
        log?.warn?.(
          {
            action,
            entityType,
            errorName: error?.name,
            errorCode: error?.code,
          },
          "Failed to write audit log"
        );
        return null;
      }
    },

    async list({ page: rawPage, limit: rawLimit, search, action, entityType, entityId } = {}) {
      try {
        await connectDb();
        const { page, limit, skip } = parsePagination({ page: rawPage, limit: rawLimit });
        const filter = buildListFilter({ action, entityType, entityId, search });
        const [logs, total] = await Promise.all([
          model.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
          model.countDocuments(filter),
        ]);

        return {
          logs: (Array.isArray(logs) ? logs : []).map(toAuditLogResponse),
          pagination: buildPaginationMeta({ page, limit, total: Number(total) || 0 }),
        };
      } catch (error) {
        if (error instanceof AppError) {
          throw error;
        }
        throw new AppError(
          "Unable to load audit logs right now. Please try again later.",
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          "DB_UNAVAILABLE"
        );
      }
    },
  };
}
