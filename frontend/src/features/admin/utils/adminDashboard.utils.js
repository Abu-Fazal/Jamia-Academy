import { formatCertificateDate } from "../../certificate/utils/certificateDisplay";

export const DEFAULT_VERIFICATION_URL = "https://www.jamiaacademy.in/certificate";
export const MAX_STUDENT_OPTIONS = 100;
export const DEFAULT_LIST_LIMIT = 10;

export const NAME_PATTERN = /^[A-Za-z][A-Za-z\s.'/-]{1,59}$/;
export const COURSE_CODE_PATTERN = /^[A-Z0-9]{2,12}$/;
export const REGISTRATION_NO_PATTERN = /^[A-Z0-9][A-Z0-9/-]{2,39}$/;
export const CERTIFICATE_PREFIX_PATTERN = /^[A-Z]{2,8}$/;
export const GRADE_PATTERN = /^[A-Z0-9+.-]{1,10}$/;
export const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const CARD_CLASS =
  "rounded-3xl border border-white/12 bg-[#0B1220]/80 p-5 text-white shadow-[0_24px_80px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:p-7";
export const SUB_CARD_CLASS =
  "rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5";
export const LABEL_CLASS =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/55";
export const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#2A9D8F] focus:bg-white/[0.09] focus:shadow-[0_0_0_3px_rgba(42,157,143,0.14)] disabled:cursor-not-allowed disabled:opacity-60";
export const SELECT_CLASS = `${INPUT_CLASS} [&>option]:bg-[#0E1728] [&>option]:text-white`;
export const TEXTAREA_CLASS =
  "w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#2A9D8F] focus:bg-white/[0.09] focus:shadow-[0_0_0_3px_rgba(42,157,143,0.14)] disabled:cursor-not-allowed disabled:opacity-60";
export const BUTTON_PRIMARY =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#2A9D8F] to-[#1F7A71] px-5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(42,157,143,0.25)] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4A261] disabled:cursor-not-allowed disabled:opacity-50";
export const BUTTON_SECONDARY =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 text-xs font-medium text-white transition hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed disabled:opacity-50";
export const BUTTON_DANGER =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#E63946]/45 bg-[#E63946]/12 px-4 text-xs font-medium text-[#FFB4B9] transition hover:bg-[#E63946]/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E63946] disabled:cursor-not-allowed disabled:opacity-50";

export function getErrorMessage(error, fallback) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export function normalizeDisplayText(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().replace(/\s+/g, " ");
}

export function normalizeUpperText(value) {
  return normalizeDisplayText(value).toUpperCase();
}

export function parseDateOnlyUtc(value) {
  const match = DATE_ONLY_PATTERN.exec(String(value || "").trim());
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

export function toDateInputValue(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return "";
  }
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addMonthsUtc(date, months) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return null;
  }
  if (!Number.isInteger(months)) {
    return null;
  }

  const originalDay = date.getUTCDate();
  const targetMonthIndex = date.getUTCMonth() + months;
  const targetYear = date.getUTCFullYear() + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0)
  ).getUTCDate();

  return new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      Math.min(originalDay, lastDayOfTargetMonth)
    )
  );
}

export function getTodayDateInput() {
  return toDateInputValue(new Date());
}

export function isValidHttpUrl(value) {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      url.username.length === 0 &&
      url.password.length === 0
    );
  } catch {
    return false;
  }
}

export function parseSkillsInput(value) {
  const rawItems = String(value || "")
    .split(/[,\n]/)
    .map(normalizeDisplayText)
    .filter(Boolean);

  if (rawItems.length === 0) {
    return { skills: [], error: "At least one skill is required." };
  }
  if (rawItems.length > 30) {
    return { skills: [], error: "Skills cannot exceed 30 items." };
  }
  if (rawItems.some((item) => item.length > 120)) {
    return {
      skills: [],
      error: "Each skill must be 120 characters or fewer.",
    };
  }

  const seen = new Set();
  const skills = [];
  for (const item of rawItems) {
    const key = item.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      skills.push(item);
    }
  }

  return { skills, error: "" };
}

export function sortCourses(courseList) {
  return [...courseList].sort((left, right) =>
    String(left.name || "").localeCompare(String(right.name || ""))
  );
}

export function createInitialCourseForm() {
  return {
    name: "",
    displayName: "",
    code: "",
    durationMonths: "",
    skills: "",
  };
}

export function createInitialStudentForm() {
  return {
    fullName: "",
    fatherName: "",
  };
}

export function createInitialIssueForm() {
  return {
    studentId: "",
    courseId: "",
    grade: "S",
    courseStartDate: "",
    issueDate: getTodayDateInput(),
  };
}

export function validateSettingsInput(form) {
  const registrationNo = normalizeUpperText(form.registrationNo);
  if (!registrationNo) {
    return { error: "Registration number is required." };
  }
  if (
    registrationNo.length > 40 ||
    !REGISTRATION_NO_PATTERN.test(registrationNo)
  ) {
    return {
      error:
        "Registration number must be 3 to 40 characters starting with a letter or digit, using letters, digits, / or -.",
    };
  }

  const certificatePrefix = normalizeUpperText(form.certificatePrefix);
  if (!certificatePrefix) {
    return { error: "Certificate prefix is required." };
  }
  if (!CERTIFICATE_PREFIX_PATTERN.test(certificatePrefix)) {
    return { error: "Certificate prefix must be 2 to 8 uppercase letters." };
  }

  const verificationBaseUrl = normalizeDisplayText(form.verificationBaseUrl);
  if (!verificationBaseUrl) {
    return { error: "Verification base URL is required." };
  }
  if (verificationBaseUrl.length > 200) {
    return {
      error: "Verification base URL must be 200 characters or fewer.",
    };
  }
  if (!isValidHttpUrl(verificationBaseUrl)) {
    return {
      error: "Enter a valid HTTP or HTTPS verification base URL.",
    };
  }

  return {
    values: {
      registrationNo,
      certificatePrefix,
      verificationBaseUrl,
    },
  };
}

export function validateCourseInput(form) {
  const name = normalizeUpperText(form.name);
  if (!name) {
    return { error: "Course name is required." };
  }
  if (name.length < 2 || name.length > 120) {
    return { error: "Course name must be 2 to 120 characters." };
  }

  const displayName = normalizeDisplayText(form.displayName);
  if (!displayName) {
    return { error: "Course display name is required." };
  }
  if (displayName.length < 2 || displayName.length > 120) {
    return { error: "Course display name must be 2 to 120 characters." };
  }

  const code = normalizeUpperText(form.code);
  if (!code) {
    return { error: "Course code is required." };
  }
  if (!COURSE_CODE_PATTERN.test(code)) {
    return {
      error: "Course code must be 2 to 12 uppercase letters or digits.",
    };
  }

  const durationRaw = String(form.durationMonths ?? "").trim();
  if (!durationRaw) {
    return { error: "Course duration is required." };
  }
  const durationMonths = Number(durationRaw);
  if (
    !Number.isInteger(durationMonths) ||
    durationMonths < 1 ||
    durationMonths > 120
  ) {
    return {
      error: "Course duration must be a whole number from 1 to 120 months.",
    };
  }

  const { skills, error: skillsError } = parseSkillsInput(form.skills);
  if (skillsError) {
    return { error: skillsError };
  }

  return {
    values: {
      name,
      displayName,
      code,
      durationMonths,
      skills,
    },
  };
}

export function validateStudentInput(form) {
  const fullName = normalizeDisplayText(form.fullName);
  if (!fullName) {
    return { error: "Student full name is required." };
  }
  if (
    fullName.length < 2 ||
    fullName.length > 60 ||
    !NAME_PATTERN.test(fullName)
  ) {
    return {
      error:
        "Student full name must be 2 to 60 characters and can use letters, spaces, . ' / -.",
    };
  }

  const fatherName = normalizeDisplayText(form.fatherName);
  if (!fatherName) {
    return { error: "Father's name is required." };
  }
  if (
    fatherName.length < 2 ||
    fatherName.length > 60 ||
    !NAME_PATTERN.test(fatherName)
  ) {
    return {
      error:
        "Father's name must be 2 to 60 characters and can use letters, spaces, . ' / -.",
    };
  }

  return { values: { fullName, fatherName } };
}

export function validateIssueInput({ form, students, courses }) {
  if (!form.studentId) {
    return { error: "Select a certificate student." };
  }
  const student = students.find((item) => item.id === form.studentId);
  if (!student) {
    return { error: "Selected certificate student was not found." };
  }

  if (!form.courseId) {
    return { error: "Select a course." };
  }
  const course = courses.find((item) => item.id === form.courseId);
  if (!course) {
    return { error: "Selected course was not found." };
  }

  const grade = normalizeUpperText(form.grade);
  if (!grade) {
    return { error: "Grade is required." };
  }
  if (!GRADE_PATTERN.test(grade)) {
    return {
      error: "Grade must be 1 to 10 characters using letters, digits, +, . or -.",
    };
  }

  if (!form.courseStartDate) {
    return { error: "Course start date is required." };
  }
  const startDate = parseDateOnlyUtc(form.courseStartDate);
  if (!startDate) {
    return { error: "Course start date must be a valid date." };
  }

  if (!form.issueDate) {
    return { error: "Issue date is required." };
  }
  const issueDate = parseDateOnlyUtc(form.issueDate);
  if (!issueDate) {
    return { error: "Issue date must be a valid date." };
  }

  const endDate = addMonthsUtc(startDate, Number(course.durationMonths));
  if (!endDate) {
    return {
      error: "Unable to calculate course end date for the selected course.",
    };
  }
  if (issueDate.getTime() < endDate.getTime()) {
    return {
      error: `Issue date cannot be before the course end date (${formatCertificateDate(endDate)}).`,
    };
  }

  return {
    values: {
      studentId: form.studentId,
      courseId: form.courseId,
      grade,
      courseStartDate: form.courseStartDate,
      issueDate: form.issueDate,
    },
  };
}
