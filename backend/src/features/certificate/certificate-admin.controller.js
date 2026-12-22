import { HTTP_STATUS } from "../../shared/constants/http-status.js";
import { buildAuditContext } from "./services/audit-log.service.js";
import { createCertificateIssueService } from "./services/certificate-issue.service.js";
import { createCertificateManagementService } from "./services/certificate-management.service.js";
import {
  validateIssueCertificateInput,
  validateRevokeCertificateInput,
} from "./validators/certificate.validation.js";

export function createAdminCertificateController({
  issueService = createCertificateIssueService(),
  managementService = createCertificateManagementService(),
} = {}) {
  return {
    async issueCertificate(req, res) {
      const input = validateIssueCertificateInput(req.body);
      const certificate = await issueService.issueCertificate(
        input,
        buildAuditContext(req)
      );

      res.status(HTTP_STATUS.CREATED).json({
        success: true,
        message: "Certificate issued successfully",
        data: { certificate },
      });
    },

    async listCertificates(req, res) {
      const { certificates, pagination } = await managementService.listCertificates(req.query);

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Certificates fetched successfully",
        data: { certificates, pagination },
      });
    },

    async getCertificate(req, res) {
      const certificate = await managementService.getCertificate(req.params.id);

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Certificate fetched successfully",
        data: { certificate },
      });
    },

    async revokeCertificate(req, res) {
      const input = validateRevokeCertificateInput(req.body);
      const certificate = await managementService.revokeCertificate(
        req.params.id,
        input,
        buildAuditContext(req)
      );

      res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Certificate revoked successfully",
        data: { certificate },
      });
    },
  };
}
