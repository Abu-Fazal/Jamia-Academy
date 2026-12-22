import { connectToDatabase } from "../../../config/database.js";
import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { DEFAULT_VERIFICATION_BASE_URL, INSTITUTE_SETTINGS_KEY } from "../certificate.constants.js";
import { createInstituteSettingsRepository } from "../repositories/institute-settings.repository.js";
import { createAuditLogService } from "./audit-log.service.js";
import { toServiceError } from "./service-error.utils.js";

const SETTINGS_ERROR_OPTIONS = Object.freeze({
  duplicateCode: "SETTINGS_CONFLICT",
  duplicateMessage: "Institute settings already exist",
  validationCode: "INVALID_SETTINGS_DATA",
  validationMessage: "Institute settings are invalid",
  castCode: "INVALID_SETTINGS",
  castMessage: "Invalid institute settings",
  unavailableMessage: "Unable to process settings request right now. Please try again later.",
});

function toSettingsResponse(settings) {
  return {
    key: settings.key,
    registrationNo: settings.registrationNo,
    certificatePrefix: settings.certificatePrefix,
    verificationBaseUrl: settings.verificationBaseUrl,
    createdAt: settings.createdAt,
    updatedAt: settings.updatedAt,
  };
}

function settingsNotFoundError() {
  return new AppError(
    "Institute certificate settings are not configured",
    HTTP_STATUS.NOT_FOUND,
    "SETTINGS_NOT_FOUND"
  );
}

export function createSettingsService({
  repository = createInstituteSettingsRepository(),
  auditService = createAuditLogService(),
  connectDb = connectToDatabase,
} = {}) {
  return {
    async getSettings() {
      try {
        await connectDb();
        const settings = await repository.findByKey(INSTITUTE_SETTINGS_KEY);
        if (!settings) {
          throw settingsNotFoundError();
        }
        return toSettingsResponse(settings);
      } catch (error) {
        throw toServiceError(error, SETTINGS_ERROR_OPTIONS);
      }
    },

    async updateSettings(input, context = {}) {
      try {
        await connectDb();
        const existing = await repository.findByKey(INSTITUTE_SETTINGS_KEY);

        const registrationNo = input.registrationNo ?? existing?.registrationNo;
        const certificatePrefix = input.certificatePrefix ?? existing?.certificatePrefix;

        if (!registrationNo || !certificatePrefix) {
          throw new AppError(
            "Registration number and certificate prefix are required to create settings",
            HTTP_STATUS.BAD_REQUEST,
            "SETTINGS_INCOMPLETE"
          );
        }

        const verificationBaseUrl =
          input.verificationBaseUrl ??
          existing?.verificationBaseUrl ??
          DEFAULT_VERIFICATION_BASE_URL;

        const saved = await repository.upsertByKey(INSTITUTE_SETTINGS_KEY, {
          registrationNo,
          certificatePrefix,
          verificationBaseUrl,
        });

        const result = toSettingsResponse({
          ...saved,
          key: saved?.key ?? INSTITUTE_SETTINGS_KEY,
        });
        await auditService.record({
          action: "settings.updated",
          entityType: "settings",
          entityId: INSTITUTE_SETTINGS_KEY,
          before: existing ? toSettingsResponse(existing) : null,
          after: result,
          context,
        });
        return result;
      } catch (error) {
        throw toServiceError(error, SETTINGS_ERROR_OPTIONS);
      }
    },
  };
}
