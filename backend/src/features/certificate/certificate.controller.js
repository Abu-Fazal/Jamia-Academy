import { HTTP_STATUS } from "../../shared/constants/http-status.js";
import { createCertificateService } from "./certificate.service.js";
import { createCertificateTokenLookupService } from "./services/certificate-token-lookup.service.js";
import { createPublicCourseService } from "./services/public-course.service.js";
import {
  validateCertificateNumber,
  validateCertificateToken,
  validateVerifyCertificateInput,
} from "./validators/certificate.validation.js";

export function createCertificateController({
  service = createCertificateService(),
  tokenLookupService = createCertificateTokenLookupService(),
  publicCourseService = createPublicCourseService(),
} = {}) {
  return {
    async verifyCertificate(req, res) {
      const validatedInput = validateVerifyCertificateInput(req.body);
      const result = await service.verifyCertificate(validatedInput);

      res.set("Cache-Control", "no-store");

      if (!result.verified) {
        res.status(HTTP_STATUS.NOT_FOUND).json({
          success: false,
          code: result.code || "CERTIFICATE_NOT_FOUND",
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

      res.set("Cache-Control", "no-store");

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Certificate fetched successfully",
        data: { certificate },
      });
    },

    async lookupCertificateByNumber(req, res) {
      const certificateNo = validateCertificateNumber(req.params.certificateNo);
      const certificate = await tokenLookupService.lookupByCertificateNo(certificateNo);

      res.set("Cache-Control", "no-store");

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Certificate fetched successfully",
        data: { certificate },
      });
    },

    async listPublicCourses(_req, res) {
      const courses = await publicCourseService.listPublicCourses();

      res.set("Cache-Control", "no-store");

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Courses fetched successfully",
        data: { courses },
      });
    },
  };
}
