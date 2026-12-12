import { VALIDATION_MESSAGES } from "../data/certificate.data";

const NAME_PATTERN = /^[A-Za-z][A-Za-z\s.'/-]{1,59}$/;
const COURSE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9\s.,&()'+/#-]{1,79}$/;

function normalizeSpaces(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

const validators = {
  fullName: (value) => {
    const trimmed = normalizeSpaces(value);
    if (!trimmed) return VALIDATION_MESSAGES.fullName.required;
    if (!NAME_PATTERN.test(trimmed)) return VALIDATION_MESSAGES.fullName.invalid;
    return "";
  },
  fatherName: (value) => {
    const trimmed = normalizeSpaces(value);
    if (!trimmed) return VALIDATION_MESSAGES.fatherName.required;
    if (!NAME_PATTERN.test(trimmed)) return VALIDATION_MESSAGES.fatherName.invalid;
    return "";
  },
  courseName: (value) => {
    const trimmed = normalizeSpaces(value);
    if (!trimmed) return VALIDATION_MESSAGES.courseName.required;
    if (!COURSE_PATTERN.test(trimmed)) return VALIDATION_MESSAGES.courseName.invalid;
    return "";
  },
};

export function validateCertificateField(name, value) {
  const validator = validators[name];
  return validator ? validator(value ?? "") : "";
}

export function validateCertificateForm(formData) {
  const errors = {};
  Object.keys(formData).forEach((key) => {
    const message = validateCertificateField(key, formData[key]);
    if (message) errors[key] = message;
  });
  return errors;
}

export function isCertificateFormValid(errors) {
  return Object.keys(errors).length === 0;
}

export function sanitizeCertificateFormData(formData) {
  return Object.entries(formData).reduce((acc, [key, value]) => {
    // The production database stores every field in uppercase, so normalize
    // the payload to uppercase as well.
    acc[key] = typeof value === "string" ? normalizeSpaces(value).toUpperCase() : value;
    return acc;
  }, {});
}
