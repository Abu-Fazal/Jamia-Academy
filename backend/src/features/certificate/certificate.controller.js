import { HTTP_STATUS } from "../../shared/constants/http-status.js";
import { createCertificateService } from "./certificate.service.js";
import { validateVerifyCertificateInput } from "./certificate.validation.js";

export function createCertificateController({ service = createCertificateService() } = {}) {
  return {
    async verifyCertificate(req, res) {
      const validatedInput = validateVerifyCertificateInput(req.body);
      const result = await service.verifyCertificate(validatedInput);

      if (!result.verified) {
        res.status(HTTP_STATUS.NOT_FOUND).json({
          success: false,
          message: result.message,
        });
        return;
      }

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: result.data.message,
        data: {
          fullName: result.data.fullName,
          courseName: result.data.courseName,
        },
      });
    },
  };
}
