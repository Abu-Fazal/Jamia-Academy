import { HTTP_STATUS } from "../../shared/constants/http-status.js";
import { buildAuditContext } from "./services/audit-log.service.js";
import { createSettingsService } from "./services/settings.service.js";
import { validateUpdateSettingsInput } from "./validators/settings.validation.js";

export function createSettingsController({ service = createSettingsService() } = {}) {
  return {
    async getSettings(_req, res) {
      const settings = await service.getSettings();
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Institute settings fetched successfully",
        data: { settings },
      });
    },

    async updateSettings(req, res) {
      const input = validateUpdateSettingsInput(req.body);
      const settings = await service.updateSettings(input, buildAuditContext(req));
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Institute settings updated successfully",
        data: { settings },
      });
    },
  };
}
