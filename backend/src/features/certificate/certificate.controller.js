import { HTTP_STATUS } from "../../shared/constants/http-status.js";
import { createCertificateService } from "./certificate.service.js";
import { createCertificateTokenLookupService } from "./services/certificate-token-lookup.service.js";
import { validateVerifyCertificateInput } from "./certificate.validation.js";
import { validateCertificateToken } from "./validators/certificate.validation.js";

export function createCertificateController({
  service = createCertificateService(),
  tokenLookupService = createCertificateTokenLookupService(),
} = {}) {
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

      const responseData = {
        fullName: result.data.fullName,
        courseName: result.data.courseName,
      };

      if (result.data.certificate) {
        responseData.certificate = result.data.certificate;
      }

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: result.data.message,
        data: responseData,
      });
    },

    async lookupCertificateByToken(req, res) {
      const verifyToken = validateCertificateToken(req.params.token);
      const certificate = await tokenLookupService.lookupByToken(verifyToken);

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Certificate fetched successfully",
        data: { certificate },
      });
    },
  };
}
