export const NAME_PATTERN = /^[A-Za-z][A-Za-z\s.'/-]{1,59}$/;
export const COURSE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9\s.,&()'+/#-]{1,79}$/;
export const COURSE_CODE_PATTERN = /^[A-Z0-9]{2,12}$/;
export const CERTIFICATE_NO_PATTERN = /^[A-Z0-9]{2,20}\/[A-Z0-9]{2,24}$/;
export const REGISTRATION_NO_PATTERN = /^[A-Z0-9][A-Z0-9/-]{2,39}$/;
export const GRADE_PATTERN = /^[A-Z0-9+.-]{1,10}$/;
export const VERIFY_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;
export const CERTIFICATE_PREFIX_PATTERN = /^[A-Z]{2,8}$/;
export const DEFAULT_CERTIFICATE_GRADE = "S";

export const CERTIFICATE_STATUS = Object.freeze({
  PENDING_INFO: "pending_info",
  ISSUED: "issued",
  REVOKED: "revoked",
});

export const CERTIFICATE_STATUS_VALUES = Object.freeze(Object.values(CERTIFICATE_STATUS));

export const COURSE_DURATION_LIMITS = Object.freeze({
  MIN_MONTHS: 1,
  MAX_MONTHS: 120,
});

export const SKILLS_LIMITS = Object.freeze({
  MIN: 1,
  MAX: 30,
  MAX_LENGTH: 120,
});

export const CERTIFICATE_SEQUENCE_WIDTH = 6;
export const CERTIFICATE_SEQUENCE_MAX = 999999;
export const INSTITUTE_SETTINGS_KEY = "institute";
export const DEFAULT_VERIFICATION_BASE_URL = "https://www.jamiaacademy.in/certificate";

export const CERTIFICATE_MESSAGES = Object.freeze({
  NOT_FOUND:
    "Record Not Found! Please verify your details and try again, or contact Jamia Academy for further assistance.",
  NOT_ISSUED:
    "Student record found, but no certificate has been issued for this course yet. Please contact Jamia Academy for assistance.",
  DB_UNAVAILABLE: "Unable to verify certificate right now. Please try again later.",
});

export function buildSuccessMessage(fullName, courseName) {
  return `Congratulations, ${fullName}! You have successfully completed the ${courseName} course at Jamia Academy.`;
}
