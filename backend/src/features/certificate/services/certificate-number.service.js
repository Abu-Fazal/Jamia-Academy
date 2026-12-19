import { HTTP_STATUS } from "../../../shared/constants/http-status.js";
import { AppError } from "../../../shared/errors/app-error.js";
import { CERTIFICATE_PREFIX_PATTERN, CERTIFICATE_SEQUENCE_MAX } from "../certificate.constants.js";
import { createCounterRepository } from "../repositories/counter.repository.js";
import { normalizeUpperText } from "../utils/normalize-certificate-data.js";
import {
  buildCertificateCounterKey,
  formatCertificateNumber,
} from "../utils/format-certificate-number.js";

function invalidNumberingConfig() {
  return new AppError(
    "Certificate numbering configuration is invalid",
    HTTP_STATUS.SERVICE_UNAVAILABLE,
    "INVALID_NUMBERING_CONFIG"
  );
}

export function createCertificateNumberService({
  counterRepository = createCounterRepository(),
  maxSequence = CERTIFICATE_SEQUENCE_MAX,
} = {}) {
  if (!Number.isInteger(maxSequence) || maxSequence < 1) {
    throw new TypeError("maxSequence must be a positive whole number");
  }

  return {
    async generateNextCertificateNumber({ certificatePrefix, courseCode, issueDate }) {
      const normalizedPrefix = normalizeUpperText(certificatePrefix);
      if (!CERTIFICATE_PREFIX_PATTERN.test(normalizedPrefix)) {
        throw invalidNumberingConfig();
      }

      let counterKey;
      try {
        counterKey = buildCertificateCounterKey({ courseCode, issueDate });
      } catch {
        throw invalidNumberingConfig();
      }

      const sequence = await counterRepository.nextSequence(counterKey);
      if (!Number.isInteger(sequence) || sequence < 1) {
        throw new AppError(
          "Certificate counter returned an invalid sequence",
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          "INVALID_COUNTER_SEQUENCE"
        );
      }

      if (sequence > maxSequence) {
        throw new AppError(
          "Certificate number sequence is exhausted for this course and year",
          HTTP_STATUS.SERVICE_UNAVAILABLE,
          "CERTIFICATE_SEQUENCE_EXHAUSTED"
        );
      }

      try {
        return formatCertificateNumber({
          certificatePrefix: normalizedPrefix,
          courseCode,
          issueDate,
          sequence,
        });
      } catch {
        throw invalidNumberingConfig();
      }
    },
  };
}
