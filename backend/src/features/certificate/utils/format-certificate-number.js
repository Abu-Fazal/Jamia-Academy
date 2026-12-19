import {
  CERTIFICATE_NO_PATTERN,
  CERTIFICATE_PREFIX_PATTERN,
  CERTIFICATE_SEQUENCE_MAX,
  CERTIFICATE_SEQUENCE_WIDTH,
  COURSE_CODE_PATTERN,
} from "../certificate.constants.js";
import { normalizeUpperText } from "./normalize-certificate-data.js";

function requireValidDate(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new TypeError("A valid issue date is required");
  }
}

export function getCertificateYearCode(issueDate) {
  requireValidDate(issueDate);
  return String(issueDate.getUTCFullYear() % 100).padStart(2, "0");
}

export function buildCertificateCounterKey({ courseCode, issueDate }) {
  const normalizedCode = normalizeUpperText(courseCode);
  if (!COURSE_CODE_PATTERN.test(normalizedCode)) {
    throw new TypeError("Course code is invalid");
  }

  return `${normalizedCode}-${getCertificateYearCode(issueDate)}`;
}

export function formatCertificateNumber({ certificatePrefix, courseCode, issueDate, sequence }) {
  const normalizedPrefix = normalizeUpperText(certificatePrefix);
  const normalizedCode = normalizeUpperText(courseCode);

  if (!CERTIFICATE_PREFIX_PATTERN.test(normalizedPrefix)) {
    throw new TypeError("Certificate prefix is invalid");
  }

  if (!COURSE_CODE_PATTERN.test(normalizedCode)) {
    throw new TypeError("Course code is invalid");
  }

  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new RangeError("Certificate sequence must be a positive whole number");
  }

  if (sequence > CERTIFICATE_SEQUENCE_MAX) {
    throw new RangeError("Certificate sequence exceeds the supported range");
  }

  const serial = String(sequence).padStart(CERTIFICATE_SEQUENCE_WIDTH, "0");
  const certificateNo = `${normalizedPrefix}${normalizedCode}/${getCertificateYearCode(issueDate)}${serial}`;

  if (!CERTIFICATE_NO_PATTERN.test(certificateNo)) {
    throw new RangeError("Generated certificate number format is invalid");
  }

  return certificateNo;
}
