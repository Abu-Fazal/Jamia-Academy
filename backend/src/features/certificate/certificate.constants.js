export const NAME_PATTERN = /^[A-Za-z][A-Za-z\s.'-]{1,59}$/;
export const PHONE_PATTERN = /^[6-9]\d{9}$/;
export const COURSE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9\s.,&()+'/-]{1,79}$/;

export const CERTIFICATE_MESSAGES = Object.freeze({
  NOT_FOUND:
    "No student found with the provided details. No record exists for this course at Jamia Academy.",
  INVALID_INPUT: "Invalid student verification details.",
  DB_UNAVAILABLE: "Unable to verify certificate right now. Please try again later.",
});

export function buildSuccessMessage(fullName, courseName) {
  return `Congratulations, ${fullName}! You have successfully completed the ${courseName} course at Jamia Academy.`;
}
