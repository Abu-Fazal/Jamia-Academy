import { HTTP_STATUS } from "../../shared/constants/http-status.js";
import { createAdminAuthService } from "./services/admin-auth.service.js";
import { validateAdminLoginInput } from "./validators/admin-auth.validation.js";

export function createAdminAuthController({ service = createAdminAuthService() } = {}) {
  return {
    async getConfig(_req, res) {
      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Admin auth configuration fetched successfully",
        data: service.getLoginConfig(),
      });
    },

    async login(req, res) {
      const input = validateAdminLoginInput(req.body);
      const result = await service.login(input);

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Admin login successful",
        data: result,
      });
    },
  };
}
