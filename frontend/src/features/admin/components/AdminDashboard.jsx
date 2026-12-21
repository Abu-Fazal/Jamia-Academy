import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiAlertTriangle,
  FiAward,
  FiBookOpen,
  FiCheckCircle,
  FiDownload,
  FiEdit2,
  FiEye,
  FiExternalLink,
  FiLayers,
  FiLogOut,
  FiPlus,
  FiPrinter,
  FiRefreshCw,
  FiSave,
  FiSearch,
  FiSettings,
  FiSlash,
  FiTrash2,
  FiUserPlus,
  FiUsers,
  FiX,
  FiXCircle,
} from "react-icons/fi";
import { LoadingSpinner } from "../../certificate/components/LoadingSpinner";
import { DownloadCertificateModal } from "../../certificate/components/DownloadCertificateModal";
import { buildCertificateSvg } from "../../certificate/utils/certificateTemplate";
import {
  formatCertificateDate,
  formatCourseDuration,
} from "../../certificate/utils/certificateDisplay";
import { printCertificate } from "../../certificate/utils/certificateExport";
import {
  createAdminCourse,
  createAdminStudent,
  deleteAdminCourse,
  deleteAdminStudent,
  getAdminSettings,
  issueAdminCertificate,
  listAdminCertificates,
  listAdminCourses,
  listAdminStudents,
  revokeAdminCertificate,
  toViewerCertificate,
  updateAdminCourse,
  updateAdminSettings,
  updateAdminStudent,
} from "../utils/adminApi";

const DEFAULT_VERIFICATION_URL = "https://www.jamiaacademy.in/certificate";
const MAX_STUDENT_OPTIONS = 100;

const NAME_PATTERN = /^[A-Za-z][A-Za-z\s.'/-]{1,59}$/;
const COURSE_CODE_PATTERN = /^[A-Z0-9]{2,12}$/;
const REGISTRATION_NO_PATTERN = /^[A-Z0-9][A-Z0-9/-]{2,39}$/;
const CERTIFICATE_PREFIX_PATTERN = /^[A-Z]{2,8}$/;
const GRADE_PATTERN = /^[A-Z0-9+.-]{1,10}$/;
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const CARD_CLASS =
  "rounded-3xl border border-white/12 bg-[#0B1220]/80 p-5 text-white shadow-[0_24px_80px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:p-7";
const SUB_CARD_CLASS =
  "rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5";
const LABEL_CLASS =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/55";
const INPUT_CLASS =
  "h-11 w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#2A9D8F] focus:bg-white/[0.09] focus:shadow-[0_0_0_3px_rgba(42,157,143,0.14)] disabled:cursor-not-allowed disabled:opacity-60";
const SELECT_CLASS = `${INPUT_CLASS} [&>option]:bg-[#0E1728] [&>option]:text-white`;
const TEXTAREA_CLASS =
  "w-full rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-[#2A9D8F] focus:bg-white/[0.09] focus:shadow-[0_0_0_3px_rgba(42,157,143,0.14)] disabled:cursor-not-allowed disabled:opacity-60";
const BUTTON_PRIMARY =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#2A9D8F] to-[#1F7A71] px-5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(42,157,143,0.25)] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4A261] disabled:cursor-not-allowed disabled:opacity-50";
const BUTTON_SECONDARY =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 text-xs font-medium text-white transition hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed disabled:opacity-50";
const BUTTON_DANGER =
  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#E63946]/45 bg-[#E63946]/12 px-4 text-xs font-medium text-[#FFB4B9] transition hover:bg-[#E63946]/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E63946] disabled:cursor-not-allowed disabled:opacity-50";

function getErrorMessage(error, fallback) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

function normalizeDisplayText(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().replace(/\s+/g, " ");
}

function normalizeUpperText(value) {
  return normalizeDisplayText(value).toUpperCase();
}

function parseDateOnlyUtc(value) {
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

function toDateInputValue(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return "";
  }
  const year = String(date.getUTCFullYear()).padStart(4, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addMonthsUtc(date, months) {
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

function getTodayDateInput() {
  return toDateInputValue(new Date());
}

function isValidHttpUrl(value) {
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

function parseSkillsInput(value) {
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

function sortCourses(courseList) {
  return [...courseList].sort((left, right) =>
    String(left.name || "").localeCompare(String(right.name || ""))
  );
}

function createInitialCourseForm() {
  return {
    name: "",
    displayName: "",
    code: "",
    durationMonths: "",
    skills: "",
  };
}

function createInitialStudentForm() {
  return {
    fullName: "",
    fatherName: "",
  };
}

function createInitialIssueForm() {
  return {
    studentId: "",
    courseId: "",
    grade: "S",
    courseStartDate: "",
    issueDate: getTodayDateInput(),
  };
}

function validateSettingsInput(form) {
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

function validateCourseInput(form) {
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

function validateStudentInput(form) {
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

function validateIssueInput({ form, students, courses }) {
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

function FieldLabel({ htmlFor, children, required = true }) {
  return (
    <label htmlFor={htmlFor} className={LABEL_CLASS}>
      {children}
      {required && (
        <>
          <span aria-hidden="true" className="ml-1 text-[#FF8A8A]">
            *
          </span>
          <span className="sr-only"> (required)</span>
        </>
      )}
    </label>
  );
}

function Message({ tone, message }) {
  if (!message) {
    return null;
  }

  const isError = tone === "error";
  return (
    <p
      role={isError ? "alert" : "status"}
      className={`mt-4 flex items-start gap-2 rounded-2xl border px-3.5 py-3 text-xs leading-relaxed ${
        isError
          ? "border-[#E63946]/40 bg-[#E63946]/10 text-[#FFB4B9]"
          : "border-[#2A9D8F]/40 bg-[#2A9D8F]/10 text-[#9BE3D9]"
      }`}
    >
      {isError ? (
        <FiAlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <FiCheckCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      <span>{message}</span>
    </p>
  );
}

function StatusBadge({ status }) {
  const isRevoked = status === "revoked";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${
        isRevoked
          ? "border-[#E63946]/40 bg-[#E63946]/12 text-[#FFB4B9]"
          : "border-[#2A9D8F]/40 bg-[#2A9D8F]/12 text-[#9BE3D9]"
      }`}
    >
      {isRevoked ? (
        <FiXCircle className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <FiCheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {isRevoked ? "Revoked" : "Issued"}
    </span>
  );
}

export function AdminDashboard({ token, onLogout, onSessionExpired }) {
  const [activeTab, setActiveTab] = useState("issue");
  const [reloadKey, setReloadKey] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [settings, setSettings] = useState(null);
  const [courses, setCourses] = useState([]);
  const [students, setStudents] = useState([]);
  const [certificates, setCertificates] = useState([]);

  const [settingsForm, setSettingsForm] = useState({
    registrationNo: "",
    certificatePrefix: "",
    verificationBaseUrl: DEFAULT_VERIFICATION_URL,
  });
  const [settingsMessage, setSettingsMessage] = useState({
    tone: "",
    message: "",
  });
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const [courseForm, setCourseForm] = useState(createInitialCourseForm);
  const [editingCourseId, setEditingCourseId] = useState("");
  const [courseMessage, setCourseMessage] = useState({
    tone: "",
    message: "",
  });
  const [isSavingCourse, setIsSavingCourse] = useState(false);

  const [studentForm, setStudentForm] = useState(createInitialStudentForm);
  const [editingStudentId, setEditingStudentId] = useState("");
  const [studentDirectorySearch, setStudentDirectorySearch] = useState("");
  const [studentMessage, setStudentMessage] = useState({
    tone: "",
    message: "",
  });
  const [isSavingStudent, setIsSavingStudent] = useState(false);

  const [issueForm, setIssueForm] = useState(createInitialIssueForm);
  const [studentSearch, setStudentSearch] = useState("");
  const [isIssuing, setIsIssuing] = useState(false);
  const [issueMessage, setIssueMessage] = useState({
    tone: "",
    message: "",
  });
  const [issuedCertificate, setIssuedCertificate] = useState(null);

  const [certificateSearch, setCertificateSearch] = useState("");
  const [certificateStatusFilter, setCertificateStatusFilter] = useState("all");
  const [actionMessage, setActionMessage] = useState({
    tone: "",
    message: "",
  });
  const [downloadTarget, setDownloadTarget] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);
  const [previewSvg, setPreviewSvg] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revokeError, setRevokeError] = useState("");
  const [isRevoking, setIsRevoking] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const handleApiError = useCallback(
    (error, fallback) => {
      if (error?.status === 401) {
        onSessionExpired?.();
        return "";
      }
      return getErrorMessage(error, fallback);
    },
    [onSessionExpired]
  );

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    async function loadAdminData() {
      setIsLoading(true);
      setLoadError("");

      try {
        const [coursesData, studentsData, certificatesData] = await Promise.all([
          listAdminCourses(token, controller.signal),
          listAdminStudents(token, controller.signal),
          listAdminCertificates(token, controller.signal),
        ]);

        let settingsData = null;
        try {
          settingsData = await getAdminSettings(token, controller.signal);
        } catch (error) {
          if (error?.status !== 404) {
            throw error;
          }
        }

        if (!isActive) {
          return;
        }

        setCourses(sortCourses(coursesData));
        setStudents(studentsData);
        setCertificates(certificatesData);
        setSettings(settingsData);
        setSettingsForm({
          registrationNo: settingsData?.registrationNo || "",
          certificatePrefix: settingsData?.certificatePrefix || "",
          verificationBaseUrl:
            settingsData?.verificationBaseUrl || DEFAULT_VERIFICATION_URL,
        });
      } catch (error) {
        if (!isActive || error?.name === "AbortError") {
          return;
        }
        const message = handleApiError(error, "Unable to load admin data.");
        if (message) {
          setLoadError(message);
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    loadAdminData();

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [handleApiError, reloadKey, token]);

  useEffect(() => {
    if (!previewTarget) {
      setPreviewSvg("");
      setPreviewError("");
      return undefined;
    }

    let isActive = true;
    setPreviewSvg("");
    setPreviewError("");

    buildCertificateSvg({
      fullName: previewTarget.fullName,
      courseName: previewTarget.courseName,
      certificate: previewTarget,
      idPrefix: "ja-admin-preview",
      embedAssets: false,
    })
      .then((svg) => {
        if (isActive) {
          setPreviewSvg(svg);
        }
      })
      .catch(() => {
        if (isActive) {
          setPreviewError("Unable to render certificate preview.");
        }
      });

    return () => {
      isActive = false;
    };
  }, [previewTarget]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") {
        return;
      }
      if (previewTarget) {
        setPreviewTarget(null);
        return;
      }
      if (deleteTarget && !isDeleting) {
        setDeleteTarget(null);
        setDeleteError("");
        return;
      }
      if (revokeTarget && !isRevoking) {
        setRevokeTarget(null);
        setRevokeReason("");
        setRevokeError("");
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [deleteTarget, isDeleting, isRevoking, previewTarget, revokeTarget]);

  const hasSettings = Boolean(
    settings?.registrationNo && settings?.certificatePrefix
  );
  const canIssue = hasSettings && courses.length > 0 && students.length > 0;

  const matchingStudents = useMemo(() => {
    const query = studentSearch.trim().toLowerCase();
    if (!query) {
      return students;
    }
    return students.filter((student) =>
      `${student.fullName || ""} ${student.fatherName || ""}`
        .toLowerCase()
        .includes(query)
    );
  }, [studentSearch, students]);

  const visibleStudents = useMemo(
    () => matchingStudents.slice(0, MAX_STUDENT_OPTIONS),
    [matchingStudents]
  );

  const selectedStudent = useMemo(
    () => students.find((student) => student.id === issueForm.studentId) || null,
    [issueForm.studentId, students]
  );

  const studentOptions = useMemo(() => {
    if (
      selectedStudent &&
      !visibleStudents.some((student) => student.id === selectedStudent.id)
    ) {
      return [selectedStudent, ...visibleStudents];
    }
    return visibleStudents;
  }, [selectedStudent, visibleStudents]);

  const matchingDirectoryStudents = useMemo(() => {
    const query = studentDirectorySearch.trim().toLowerCase();
    if (!query) {
      return students;
    }
    return students.filter((student) =>
      `${student.fullName || ""} ${student.fatherName || ""}`
        .toLowerCase()
        .includes(query)
    );
  }, [studentDirectorySearch, students]);

  const visibleDirectoryStudents = useMemo(
    () => matchingDirectoryStudents.slice(0, MAX_STUDENT_OPTIONS),
    [matchingDirectoryStudents]
  );

  const selectedIssueCourse = useMemo(
    () => courses.find((course) => course.id === issueForm.courseId) || null,
    [courses, issueForm.courseId]
  );

  const computedIssueCourseEndDate = useMemo(() => {
    if (!selectedIssueCourse || !issueForm.courseStartDate) {
      return null;
    }
    const startDate = parseDateOnlyUtc(issueForm.courseStartDate);
    if (!startDate) {
      return null;
    }
    return addMonthsUtc(startDate, Number(selectedIssueCourse.durationMonths));
  }, [issueForm.courseStartDate, selectedIssueCourse]);

  const computedIssueCourseEndValue = computedIssueCourseEndDate
    ? toDateInputValue(computedIssueCourseEndDate)
    : "";
  const computedIssueCourseEndLabel = computedIssueCourseEndDate
    ? formatCertificateDate(computedIssueCourseEndDate)
    : "";

  const issuedViewer = useMemo(
    () =>
      issuedCertificate
        ? toViewerCertificate(issuedCertificate, settings?.verificationBaseUrl)
        : null,
    [issuedCertificate, settings?.verificationBaseUrl]
  );

  const filteredCertificates = useMemo(() => {
    const query = certificateSearch.trim().toLowerCase();
    const verificationBaseUrl = settings?.verificationBaseUrl;
    return certificates.filter((certificate) => {
      if (
        certificateStatusFilter !== "all" &&
        certificate.status !== certificateStatusFilter
      ) {
        return false;
      }
      if (!query) {
        return true;
      }
      const viewer = toViewerCertificate(certificate, verificationBaseUrl);
      return [
        certificate.certificateNo,
        certificate.registrationNo,
        viewer.fullName,
        viewer.fatherName,
        viewer.courseName,
        certificate.grade,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [
    certificateSearch,
    certificateStatusFilter,
    certificates,
    settings?.verificationBaseUrl,
  ]);

  const issuedCount = useMemo(
    () =>
      certificates.filter((certificate) => certificate.status === "issued")
        .length,
    [certificates]
  );
  const revokedCount = certificates.length - issuedCount;

  const scrollToForm = (elementId) => {
    if (typeof document === "undefined") {
      return;
    }
    window.requestAnimationFrame(() => {
      document
        .getElementById(elementId)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const resetCourseForm = () => {
    setEditingCourseId("");
    setCourseForm(createInitialCourseForm());
  };

  const resetStudentForm = () => {
    setEditingStudentId("");
    setStudentForm(createInitialStudentForm());
  };

  const handleSaveSettings = async (event) => {
    event.preventDefault();
    if (isSavingSettings) {
      return;
    }

    const validation = validateSettingsInput(settingsForm);
    if (validation.error) {
      setSettingsMessage({ tone: "error", message: validation.error });
      return;
    }

    setIsSavingSettings(true);
    setSettingsMessage({ tone: "", message: "" });

    try {
      const saved = await updateAdminSettings(token, validation.values);
      if (!saved) {
        throw new Error("Institute settings response was empty.");
      }

      setSettings(saved);
      setSettingsForm({
        registrationNo: saved.registrationNo || validation.values.registrationNo,
        certificatePrefix:
          saved.certificatePrefix || validation.values.certificatePrefix,
        verificationBaseUrl:
          saved.verificationBaseUrl || validation.values.verificationBaseUrl,
      });
      setSettingsMessage({
        tone: "success",
        message: "Institute certificate settings saved.",
      });
    } catch (error) {
      const message = handleApiError(
        error,
        "Unable to save institute settings."
      );
      if (message) {
        setSettingsMessage({ tone: "error", message });
      }
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleEditCourse = (course) => {
    setEditingCourseId(course.id || "");
    setCourseForm({
      name: course.name || "",
      displayName: course.displayName || "",
      code: course.code || "",
      durationMonths:
        course.durationMonths !== undefined && course.durationMonths !== null
          ? String(course.durationMonths)
          : "",
      skills: Array.isArray(course.skills) ? course.skills.join(", ") : "",
    });
    setCourseMessage({ tone: "", message: "" });
    scrollToForm("admin-course-form");
  };

  const handleSaveCourse = async (event) => {
    event.preventDefault();
    if (isSavingCourse) {
      return;
    }

    const validation = validateCourseInput(courseForm);
    if (validation.error) {
      setCourseMessage({ tone: "error", message: validation.error });
      return;
    }

    setIsSavingCourse(true);
    setCourseMessage({ tone: "", message: "" });

    try {
      if (editingCourseId) {
        const updated = await updateAdminCourse(
          token,
          editingCourseId,
          validation.values
        );
        if (!updated) {
          throw new Error("Course update response was empty.");
        }
        setCourses((previous) =>
          sortCourses(
            previous.map((course) =>
              course.id === updated.id ? updated : course
            )
          )
        );
        setCourseMessage({
          tone: "success",
          message: `Course ${updated.name} updated successfully.`,
        });
      } else {
        const created = await createAdminCourse(token, validation.values);
        if (!created) {
          throw new Error("Course create response was empty.");
        }
        setCourses((previous) => sortCourses([...previous, created]));
        setCourseMessage({
          tone: "success",
          message: `Course ${created.name} created successfully.`,
        });
      }

      resetCourseForm();
    } catch (error) {
      const message = handleApiError(error, "Unable to save course.");
      if (message) {
        setCourseMessage({ tone: "error", message });
      }
    } finally {
      setIsSavingCourse(false);
    }
  };

  const handleEditStudent = (student) => {
    setEditingStudentId(student.id || "");
    setStudentForm({
      fullName: student.fullName || "",
      fatherName: student.fatherName || "",
    });
    setStudentMessage({ tone: "", message: "" });
    scrollToForm("admin-student-form");
  };

  const handleSaveStudent = async (event) => {
    event.preventDefault();
    if (isSavingStudent) {
      return;
    }

    const validation = validateStudentInput(studentForm);
    if (validation.error) {
      setStudentMessage({ tone: "error", message: validation.error });
      return;
    }

    setIsSavingStudent(true);
    setStudentMessage({ tone: "", message: "" });

    try {
      if (editingStudentId) {
        const updated = await updateAdminStudent(
          token,
          editingStudentId,
          validation.values
        );
        if (!updated) {
          throw new Error("Student update response was empty.");
        }
        setStudents((previous) =>
          previous.map((student) =>
            student.id === updated.id ? updated : student
          )
        );
        setStudentMessage({
          tone: "success",
          message: `Certificate student ${updated.fullName} updated successfully.`,
        });
      } else {
        const created = await createAdminStudent(token, validation.values);
        if (!created) {
          throw new Error("Student create response was empty.");
        }
        setStudents((previous) => [created, ...previous]);
        setStudentMessage({
          tone: "success",
          message: `${created.fullName} added to certificate students.`,
        });
      }

      resetStudentForm();
    } catch (error) {
      const message = handleApiError(error, "Unable to save student.");
      if (message) {
        setStudentMessage({ tone: "error", message });
      }
    } finally {
      setIsSavingStudent(false);
    }
  };

  const handleIssueCertificate = async (event) => {
    event.preventDefault();
    if (isIssuing) {
      return;
    }

    const validation = validateIssueInput({
      form: issueForm,
      students,
      courses,
    });
    if (validation.error) {
      setIssueMessage({ tone: "error", message: validation.error });
      return;
    }

    setIsIssuing(true);
    setIssueMessage({ tone: "", message: "" });
    setIssuedCertificate(null);

    try {
      const created = await issueAdminCertificate(token, validation.values);
      if (!created) {
        throw new Error("Certificate issue response was empty.");
      }

      setCertificates((previous) => [
        created,
        ...previous.filter((item) => item.id !== created.id),
      ]);
      setIssuedCertificate(created);
      setIssueForm(createInitialIssueForm());
      setStudentSearch("");
      setIssueMessage({
        tone: "success",
        message: `Certificate ${created.certificateNo} issued successfully.`,
      });
    } catch (error) {
      const message = handleApiError(error, "Unable to issue certificate.");
      if (message) {
        setIssueMessage({ tone: "error", message });
      }
    } finally {
      setIsIssuing(false);
    }
  };

  const handlePrint = useCallback(async (viewer) => {
    if (!viewer) {
      return;
    }

    setActionMessage({ tone: "", message: "" });
    try {
      await printCertificate({
        fullName: viewer.fullName,
        courseName: viewer.courseName,
        certificate: viewer,
      });
    } catch (error) {
      setActionMessage({
        tone: "error",
        message: getErrorMessage(error, "Unable to print certificate."),
      });
    }
  }, []);

  const handleConfirmRevoke = async () => {
    if (!revokeTarget || isRevoking) {
      return;
    }

    const reason = normalizeDisplayText(revokeReason);
    if (!reason) {
      setRevokeError("Revocation reason is required.");
      return;
    }
    if (reason.length < 3 || reason.length > 300) {
      setRevokeError(
        "Revocation reason must be between 3 and 300 characters."
      );
      return;
    }

    setIsRevoking(true);
    setRevokeError("");

    try {
      const updated = await revokeAdminCertificate(
        token,
        revokeTarget.id,
        reason
      );
      if (!updated) {
        throw new Error("Certificate revoke response was empty.");
      }

      setCertificates((previous) =>
        previous.map((certificate) =>
          certificate.id === updated.id ? updated : certificate
        )
      );
      setIssuedCertificate((previous) =>
        previous && previous.id === updated.id ? updated : previous
      );
      setActionMessage({
        tone: "success",
        message: `Certificate ${updated.certificateNo} revoked successfully.`,
      });
      setRevokeTarget(null);
      setRevokeReason("");
    } catch (error) {
      const message = handleApiError(error, "Unable to revoke certificate.");
      if (message) {
        setRevokeError(message);
      }
    } finally {
      setIsRevoking(false);
    }
  };

  const handleConfirmDelete = async () => {
    const target = deleteTarget;
    if (!target || isDeleting) {
      return;
    }

    setIsDeleting(true);
    setDeleteError("");

    try {
      if (target.type === "course") {
        await deleteAdminCourse(token, target.id);
        setCourses((previous) =>
          previous.filter((course) => course.id !== target.id)
        );
        if (editingCourseId === target.id) {
          resetCourseForm();
        }
        setIssueForm((previous) =>
          previous.courseId === target.id
            ? { ...previous, courseId: "" }
            : previous
        );
        setCourseMessage({
          tone: "success",
          message: `Course ${target.label} deleted successfully.`,
        });
      } else {
        await deleteAdminStudent(token, target.id);
        setStudents((previous) =>
          previous.filter((student) => student.id !== target.id)
        );
        if (editingStudentId === target.id) {
          resetStudentForm();
        }
        setIssueForm((previous) =>
          previous.studentId === target.id
            ? { ...previous, studentId: "" }
            : previous
        );
        setStudentMessage({
          tone: "success",
          message: `Student ${target.label} deleted successfully.`,
        });
      }

      setDeleteTarget(null);
    } catch (error) {
      const message = handleApiError(error, "Unable to delete record.");
      if (message) {
        setDeleteError(message);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const tabs = [
    { id: "issue", label: "Issue Certificate", icon: FiAward },
    {
      id: "certificates",
      label: `Certificates (${certificates.length})`,
      icon: FiLayers,
    },
    {
      id: "courses",
      label: `Courses (${courses.length})`,
      icon: FiBookOpen,
    },
    {
      id: "students",
      label: `Students (${students.length})`,
      icon: FiUsers,
    },
    { id: "settings", label: "Settings", icon: FiSettings },
  ];

  if (isLoading) {
    return (
      <div
        className={`${CARD_CLASS} mx-auto flex max-w-6xl flex-col items-center justify-center py-16 text-center`}
      >
        <LoadingSpinner className="h-8 w-8 text-[#2A9D8F]" />
        <p className="mt-4 text-sm text-white/65">Loading admin panel...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className={`${CARD_CLASS} mx-auto max-w-2xl text-center`}>
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#E63946]/40 bg-[#E63946]/12 text-[#FFB4B9]">
          <FiAlertTriangle className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 font-[Poppins] text-2xl font-bold text-white">
          Unable To Load Admin Panel
        </h1>
        <p role="alert" className="mt-2 text-sm leading-relaxed text-white/65">
          {loadError}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            className={BUTTON_PRIMARY}
          >
            <FiRefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </button>
          <button type="button" onClick={onLogout} className={BUTTON_SECONDARY}>
            <FiLogOut className="h-4 w-4" aria-hidden="true" />
            Logout
          </button>
        </div>
      </div>
    );
  }

  return (
    <section
      className="mx-auto w-full max-w-6xl text-white"
      aria-label="Admin panel"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F4A261]">
            Jamia Academy
          </p>
          <h1 className="mt-1 font-[Poppins] text-3xl font-extrabold tracking-tight sm:text-4xl">
            Certificate Admin
          </h1>
          <p className="mt-1 text-sm text-white/55">
            Manage settings, courses, students, and issue, verify, download, or
            revoke certificates.
          </p>
        </div>
        <button type="button" onClick={onLogout} className={BUTTON_SECONDARY}>
          <FiLogOut className="h-4 w-4" aria-hidden="true" />
          Logout
        </button>
      </div>

      <nav
        aria-label="Admin sections"
        className="mb-5 flex flex-wrap gap-2 rounded-2xl border border-white/10 bg-white/[0.04] p-1.5"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex h-10 min-w-[132px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold transition sm:text-sm ${
                isActive
                  ? "bg-[#2A9D8F] text-white shadow-[0_6px_20px_rgba(42,157,143,0.28)]"
                  : "text-white/65 hover:bg-white/[0.08] hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      {activeTab === "settings" && (
        <section className={CARD_CLASS}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-[Poppins] text-xl font-bold text-white">
                Institute Certificate Settings
              </h2>
              <p className="mt-1 text-sm text-white/55">
                Registration number and certificate prefix are applied to every
                newly issued certificate.
              </p>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${
                hasSettings
                  ? "border-[#2A9D8F]/40 bg-[#2A9D8F]/12 text-[#9BE3D9]"
                  : "border-[#F4A261]/40 bg-[#F4A261]/12 text-[#FFD166]"
              }`}
            >
              {hasSettings ? "Configured" : "Not Configured"}
            </span>
          </div>

          <form
            onSubmit={handleSaveSettings}
            noValidate
            className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3"
          >
            <div>
              <FieldLabel htmlFor="admin-registration-no">
                Registration No.
              </FieldLabel>
              <input
                id="admin-registration-no"
                type="text"
                required
                aria-required="true"
                maxLength={40}
                value={settingsForm.registrationNo}
                onChange={(event) =>
                  setSettingsForm((previous) => ({
                    ...previous,
                    registrationNo: event.target.value,
                  }))
                }
                placeholder="DL08/0036825"
                disabled={isSavingSettings}
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-[11px] text-white/45">
                3 to 40 characters using letters, digits, / or -.
              </p>
            </div>
            <div>
              <FieldLabel htmlFor="admin-certificate-prefix">
                Certificate Prefix
              </FieldLabel>
              <input
                id="admin-certificate-prefix"
                type="text"
                required
                aria-required="true"
                maxLength={8}
                value={settingsForm.certificatePrefix}
                onChange={(event) =>
                  setSettingsForm((previous) => ({
                    ...previous,
                    certificatePrefix: event.target.value,
                  }))
                }
                placeholder="JA"
                disabled={isSavingSettings}
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-[11px] text-white/45">
                2 to 8 uppercase letters, for example JA.
              </p>
            </div>
            <div>
              <FieldLabel htmlFor="admin-verification-url">
                Verification Base URL
              </FieldLabel>
              <input
                id="admin-verification-url"
                type="url"
                required
                aria-required="true"
                maxLength={200}
                value={settingsForm.verificationBaseUrl}
                onChange={(event) =>
                  setSettingsForm((previous) => ({
                    ...previous,
                    verificationBaseUrl: event.target.value,
                  }))
                }
                placeholder={DEFAULT_VERIFICATION_URL}
                disabled={isSavingSettings}
                className={INPUT_CLASS}
              />
              <p className="mt-1 text-[11px] text-white/45">
                Production: https://www.jamiaacademy.in/certificate. Local
                testing: http://localhost:5173/certificate.
              </p>
            </div>
            <div className="md:col-span-3">
              <p className="mb-3 text-[11px] text-white/45">
                All fields marked * are required.
              </p>
              <button
                type="submit"
                disabled={isSavingSettings}
                className={BUTTON_PRIMARY}
              >
                {isSavingSettings ? (
                  <LoadingSpinner className="h-4 w-4" />
                ) : (
                  <FiSave className="h-4 w-4" aria-hidden="true" />
                )}
                {isSavingSettings ? "Saving..." : "Save Settings"}
              </button>
              <Message {...settingsMessage} />
            </div>
          </form>
        </section>
      )}

      {activeTab === "courses" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.9fr_1.1fr]">
          <section id="admin-course-form" className={CARD_CLASS}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-[Poppins] text-xl font-bold text-white">
                  {editingCourseId
                    ? "Edit Course Master"
                    : "Add Course Master"}
                </h2>
                <p className="mt-1 text-sm text-white/55">
                  Duration and skills are copied to every certificate issued for
                  this course.
                </p>
              </div>
              {editingCourseId && (
                <span className="rounded-full border border-[#F4A261]/40 bg-[#F4A261]/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FFD166]">
                  Editing
                </span>
              )}
            </div>

            <form
              onSubmit={handleSaveCourse}
              noValidate
              className="mt-5 flex flex-col gap-4"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="admin-course-name">
                    Course Name
                  </FieldLabel>
                  <input
                    id="admin-course-name"
                    type="text"
                    required
                    aria-required="true"
                    maxLength={120}
                    value={courseForm.name}
                    onChange={(event) =>
                      setCourseForm((previous) => ({
                        ...previous,
                        name: event.target.value,
                      }))
                    }
                    placeholder="ADVANCED COMPUTER CONCEPTS"
                    disabled={isSavingCourse}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="admin-course-code">
                    Course Code
                  </FieldLabel>
                  <input
                    id="admin-course-code"
                    type="text"
                    required
                    aria-required="true"
                    maxLength={12}
                    value={courseForm.code}
                    onChange={(event) =>
                      setCourseForm((previous) => ({
                        ...previous,
                        code: event.target.value,
                      }))
                    }
                    placeholder="ADFA"
                    disabled={isSavingCourse}
                    className={INPUT_CLASS}
                  />
                  <p className="mt-1 text-[11px] text-white/45">
                    2 to 12 uppercase letters or digits.
                  </p>
                </div>
                <div>
                  <FieldLabel htmlFor="admin-course-display-name">
                    Display Name
                  </FieldLabel>
                  <input
                    id="admin-course-display-name"
                    type="text"
                    required
                    aria-required="true"
                    maxLength={120}
                    value={courseForm.displayName}
                    onChange={(event) =>
                      setCourseForm((previous) => ({
                        ...previous,
                        displayName: event.target.value,
                      }))
                    }
                    placeholder="Advanced Computer Concepts"
                    disabled={isSavingCourse}
                    className={INPUT_CLASS}
                  />
                  <p className="mt-1 text-[11px] text-white/45">
                    Printed on the certificate.
                  </p>
                </div>
                <div>
                  <FieldLabel htmlFor="admin-course-duration">
                    Duration (Months)
                  </FieldLabel>
                  <input
                    id="admin-course-duration"
                    type="number"
                    required
                    aria-required="true"
                    min="1"
                    max="120"
                    step="1"
                    value={courseForm.durationMonths}
                    onChange={(event) =>
                      setCourseForm((previous) => ({
                        ...previous,
                        durationMonths: event.target.value,
                      }))
                    }
                    placeholder="6"
                    disabled={isSavingCourse}
                    className={INPUT_CLASS}
                  />
                  <p className="mt-1 text-[11px] text-white/45">
                    Whole number from 1 to 120 months.
                  </p>
                </div>
              </div>
              <div>
                <FieldLabel htmlFor="admin-course-skills">Skills</FieldLabel>
                <textarea
                  id="admin-course-skills"
                  rows="3"
                  required
                  aria-required="true"
                  value={courseForm.skills}
                  onChange={(event) =>
                    setCourseForm((previous) => ({
                      ...previous,
                      skills: event.target.value,
                    }))
                  }
                  placeholder="Advanced Excel, MS Word, PowerPoint"
                  disabled={isSavingCourse}
                  className={TEXTAREA_CLASS}
                />
                <p className="mt-1 text-[11px] text-white/45">
                  Separate skills with a comma or new line. Maximum 30 skills,
                  each up to 120 characters.
                </p>
              </div>
              <div>
                <p className="mb-3 text-[11px] text-white/45">
                  All fields marked * are required.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={isSavingCourse}
                    className={BUTTON_PRIMARY}
                  >
                    {isSavingCourse ? (
                      <LoadingSpinner className="h-4 w-4" />
                    ) : editingCourseId ? (
                      <FiSave className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <FiPlus className="h-4 w-4" aria-hidden="true" />
                    )}
                    {isSavingCourse
                      ? "Saving..."
                      : editingCourseId
                        ? "Update Course"
                        : "Create Course"}
                  </button>
                  {editingCourseId && (
                    <button
                      type="button"
                      onClick={() => {
                        resetCourseForm();
                        setCourseMessage({ tone: "", message: "" });
                      }}
                      disabled={isSavingCourse}
                      className={BUTTON_SECONDARY}
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
                <Message {...courseMessage} />
              </div>
            </form>
          </section>

          <section className={CARD_CLASS}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-[Poppins] text-xl font-bold text-white">
                  Course Master
                </h2>
                <p className="mt-1 text-sm text-white/55">
                  {courses.length} courses available for certificate issuance.
                </p>
              </div>
            </div>

            {courses.length === 0 ? (
              <p className="mt-5 rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm leading-relaxed text-white/55">
                No courses yet. Add a course master before issuing
                certificates.
              </p>
            ) : (
              <ul className="mt-5 flex max-h-[720px] flex-col gap-3 overflow-y-auto pr-1">
                {courses.map((course) => (
                  <li
                    key={course.id || course.code}
                    className={SUB_CARD_CLASS}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {course.displayName || course.name}
                        </p>
                        <p className="mt-1 text-xs text-white/50">
                          {course.name} · {course.code} ·{" "}
                          {formatCourseDuration(course.durationMonths) || "Duration N/A"}
                        </p>
                      </div>
                    </div>
                    {Array.isArray(course.skills) && course.skills.length > 0 && (
                      <p className="mt-2 text-xs leading-relaxed text-white/55">
                        {course.skills.join(", ")}
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditCourse(course)}
                        className={BUTTON_SECONDARY}
                      >
                        <FiEdit2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTarget({
                            type: "course",
                            id: course.id,
                            label: `${course.name} (${course.code})`,
                          });
                          setDeleteError("");
                        }}
                        className={BUTTON_DANGER}
                      >
                        <FiTrash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {activeTab === "students" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.85fr_1.15fr]">
          <section id="admin-student-form" className={CARD_CLASS}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-[Poppins] text-xl font-bold text-white">
                  {editingStudentId
                    ? "Edit Certificate Student"
                    : "Add Certificate Student"}
                </h2>
                <p className="mt-1 text-sm text-white/55">
                  Student name and father name are saved as certificate
                  snapshots when a certificate is issued.
                </p>
              </div>
              {editingStudentId && (
                <span className="rounded-full border border-[#F4A261]/40 bg-[#F4A261]/12 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FFD166]">
                  Editing
                </span>
              )}
            </div>

            <form
              onSubmit={handleSaveStudent}
              noValidate
              className="mt-5 flex flex-col gap-4"
            >
              <div>
                <FieldLabel htmlFor="admin-student-full-name">
                  Student Full Name
                </FieldLabel>
                <input
                  id="admin-student-full-name"
                  type="text"
                  required
                  aria-required="true"
                  maxLength={60}
                  value={studentForm.fullName}
                  onChange={(event) =>
                    setStudentForm((previous) => ({
                      ...previous,
                      fullName: event.target.value,
                    }))
                  }
                  placeholder="Student full name"
                  disabled={isSavingStudent}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <FieldLabel htmlFor="admin-student-father-name">
                  Father&apos;s Name
                </FieldLabel>
                <input
                  id="admin-student-father-name"
                  type="text"
                  required
                  aria-required="true"
                  maxLength={60}
                  value={studentForm.fatherName}
                  onChange={(event) =>
                    setStudentForm((previous) => ({
                      ...previous,
                      fatherName: event.target.value,
                    }))
                  }
                  placeholder="Father's name"
                  disabled={isSavingStudent}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <p className="mb-3 text-[11px] text-white/45">
                  All fields marked * are required.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={isSavingStudent}
                    className={BUTTON_PRIMARY}
                  >
                    {isSavingStudent ? (
                      <LoadingSpinner className="h-4 w-4" />
                    ) : editingStudentId ? (
                      <FiSave className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <FiUserPlus className="h-4 w-4" aria-hidden="true" />
                    )}
                    {isSavingStudent
                      ? "Saving..."
                      : editingStudentId
                        ? "Update Student"
                        : "Add Student"}
                  </button>
                  {editingStudentId && (
                    <button
                      type="button"
                      onClick={() => {
                        resetStudentForm();
                        setStudentMessage({ tone: "", message: "" });
                      }}
                      disabled={isSavingStudent}
                      className={BUTTON_SECONDARY}
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
                <Message {...studentMessage} />
              </div>
            </form>

            <div className="mt-6 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#F4A261]/35 bg-[#F4A261]/12 text-[#F4A261]">
                <FiUsers className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">
                  {students.length} certificate students available
                </p>
                <p className="mt-1 text-xs text-white/50">
                  Search, edit, or remove students from the directory on the
                  right.
                </p>
              </div>
            </div>
          </section>

          <section className={CARD_CLASS}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-[Poppins] text-xl font-bold text-white">
                  Certificate Students
                </h2>
                <p className="mt-1 text-sm text-white/55">
                  {matchingDirectoryStudents.length} of {students.length}{" "}
                  students match your search.
                </p>
              </div>
            </div>

            <div className="relative mt-4">
              <FiSearch
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
                aria-hidden="true"
              />
              <input
                type="search"
                value={studentDirectorySearch}
                onChange={(event) =>
                  setStudentDirectorySearch(event.target.value)
                }
                placeholder="Search students by name or father name"
                aria-label="Search certificate students"
                className={`${INPUT_CLASS} pl-10`}
              />
            </div>
            <p className="mt-1 text-[11px] text-white/45">
              Showing {visibleDirectoryStudents.length} of{" "}
              {matchingDirectoryStudents.length} matching students. Maximum{" "}
              {MAX_STUDENT_OPTIONS} results per query.
            </p>

            {visibleDirectoryStudents.length === 0 ? (
              <p className="mt-5 rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm leading-relaxed text-white/55">
                {students.length === 0
                  ? "No certificate students yet. Add the first student using the form."
                  : "No students matched this search."}
              </p>
            ) : (
              <ul className="mt-4 flex max-h-[720px] flex-col gap-3 overflow-y-auto pr-1">
                {visibleDirectoryStudents.map((student) => (
                  <li
                    key={student.id}
                    className={`${SUB_CARD_CLASS} flex flex-wrap items-center justify-between gap-3`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {student.fullName}
                      </p>
                      <p className="mt-1 text-xs text-white/50">
                        Father&apos;s Name: {student.fatherName}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditStudent(student)}
                        className={BUTTON_SECONDARY}
                      >
                        <FiEdit2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTarget({
                            type: "student",
                            id: student.id,
                            label: student.fullName,
                          });
                          setDeleteError("");
                        }}
                        className={BUTTON_DANGER}
                      >
                        <FiTrash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {activeTab === "issue" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.15fr_0.85fr]">
          <section className={CARD_CLASS}>
            <h2 className="font-[Poppins] text-xl font-bold text-white">
              Issue New Certificate
            </h2>
            <p className="mt-1 text-sm text-white/55">
              Select a student and course. The backend calculates the course
              end date, certificate number, and verification token.
            </p>

            {!canIssue && (
              <div className="mt-4 rounded-2xl border border-[#F4A261]/35 bg-[#F4A261]/10 p-4 text-xs leading-relaxed text-[#FFE4BF]">
                {!hasSettings && (
                  <p>
                    Institute settings are missing. Save the registration number
                    and certificate prefix first.{" "}
                    <button
                      type="button"
                      onClick={() => setActiveTab("settings")}
                      className="font-semibold text-[#FFD166] underline underline-offset-2"
                    >
                      Open Settings
                    </button>
                  </p>
                )}
                {courses.length === 0 && (
                  <p>
                    No course exists. Add a course master first.{" "}
                    <button
                      type="button"
                      onClick={() => setActiveTab("courses")}
                      className="font-semibold text-[#FFD166] underline underline-offset-2"
                    >
                      Open Courses
                    </button>
                  </p>
                )}
                {students.length === 0 && (
                  <p>
                    No certificate students exist. Add a student first.{" "}
                    <button
                      type="button"
                      onClick={() => setActiveTab("students")}
                      className="font-semibold text-[#FFD166] underline underline-offset-2"
                    >
                      Open Students
                    </button>
                  </p>
                )}
              </div>
            )}

            <form
              onSubmit={handleIssueCertificate}
              noValidate
              className="mt-5 flex flex-col gap-4"
            >
              <div>
                <label htmlFor="admin-issue-student-search" className={LABEL_CLASS}>
                  Search Student
                </label>
                <div className="relative">
                  <FiSearch
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-issue-student-search"
                    type="search"
                    value={studentSearch}
                    onChange={(event) => setStudentSearch(event.target.value)}
                    placeholder="Search by student name or father name"
                    disabled={isIssuing || students.length === 0}
                    className={`${INPUT_CLASS} pl-10`}
                  />
                </div>
                <p className="mt-1 text-[11px] text-white/45">
                  Showing {studentOptions.length} of {students.length} students.
                  Up to {MAX_STUDENT_OPTIONS} matches are listed per query.
                </p>
              </div>

              <div>
                <FieldLabel htmlFor="admin-issue-student">Student</FieldLabel>
                <select
                  id="admin-issue-student"
                  required
                  aria-required="true"
                  value={issueForm.studentId}
                  onChange={(event) =>
                    setIssueForm((previous) => ({
                      ...previous,
                      studentId: event.target.value,
                    }))
                  }
                  disabled={isIssuing || students.length === 0}
                  className={SELECT_CLASS}
                >
                  <option value="">Select student</option>
                  {studentOptions.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.fullName} · {student.fatherName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="admin-issue-course">Course</FieldLabel>
                  <select
                    id="admin-issue-course"
                    required
                    aria-required="true"
                    value={issueForm.courseId}
                    onChange={(event) =>
                      setIssueForm((previous) => ({
                        ...previous,
                        courseId: event.target.value,
                      }))
                    }
                    disabled={isIssuing || courses.length === 0}
                    className={SELECT_CLASS}
                  >
                    <option value="">Select course</option>
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.displayName || course.name} ({course.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <FieldLabel htmlFor="admin-issue-grade">Grade</FieldLabel>
                  <input
                    id="admin-issue-grade"
                    type="text"
                    required
                    aria-required="true"
                    maxLength={10}
                    value={issueForm.grade}
                    onChange={(event) =>
                      setIssueForm((previous) => ({
                        ...previous,
                        grade: event.target.value,
                      }))
                    }
                    placeholder="A+"
                    disabled={isIssuing}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="admin-issue-course-start">
                    Course Start Date
                  </FieldLabel>
                  <input
                    id="admin-issue-course-start"
                    type="date"
                    required
                    aria-required="true"
                    value={issueForm.courseStartDate}
                    onChange={(event) =>
                      setIssueForm((previous) => ({
                        ...previous,
                        courseStartDate: event.target.value,
                      }))
                    }
                    disabled={isIssuing}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="admin-issue-date">
                    Issue Date
                  </FieldLabel>
                  <input
                    id="admin-issue-date"
                    type="date"
                    required
                    aria-required="true"
                    min={computedIssueCourseEndValue || undefined}
                    value={issueForm.issueDate}
                    onChange={(event) =>
                      setIssueForm((previous) => ({
                        ...previous,
                        issueDate: event.target.value,
                      }))
                    }
                    disabled={isIssuing}
                    className={INPUT_CLASS}
                  />
                  <p className="mt-1 text-[11px] text-white/45">
                    {computedIssueCourseEndLabel
                      ? `Course ends on ${computedIssueCourseEndLabel}. Issue date must be on or after this date.`
                      : "Course end date is calculated from the start date and course duration. Issue date must be on or after it."}
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-3 text-[11px] text-white/45">
                  All fields marked * are required.
                </p>
                <button
                  type="submit"
                  disabled={isIssuing || !canIssue}
                  className={BUTTON_PRIMARY}
                >
                  {isIssuing ? (
                    <LoadingSpinner className="h-4 w-4" />
                  ) : (
                    <FiAward className="h-4 w-4" aria-hidden="true" />
                  )}
                  {isIssuing ? "Issuing Certificate..." : "Issue Certificate"}
                </button>
                <Message {...issueMessage} />
              </div>
            </form>
          </section>

          <section className={CARD_CLASS}>
            <h2 className="font-[Poppins] text-xl font-bold text-white">
              Issued Certificate
            </h2>
            <p className="mt-1 text-sm text-white/55">
              A newly issued certificate appears here for immediate preview,
              download, and print.
            </p>

            {!issuedViewer ? (
              <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm leading-relaxed text-white/50">
                No certificate has been issued in this session yet.
              </div>
            ) : (
              <div className="mt-5">
                <div className="rounded-2xl border border-[#2A9D8F]/35 bg-[#2A9D8F]/10 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#9BE3D9]">
                        Certificate No.
                      </p>
                      <p className="mt-1 break-all font-[Poppins] text-lg font-bold text-white">
                        {issuedViewer.certificateNo}
                      </p>
                    </div>
                    <StatusBadge status={issuedViewer.status} />
                  </div>
                  <p className="mt-3 text-base font-semibold text-white">
                    {issuedViewer.fullName}
                  </p>
                  <p className="mt-0.5 text-xs text-white/55">
                    Father&apos;s Name:{" "}
                    {issuedViewer.fatherName || "Not available"}
                  </p>
                  <p className="mt-2 text-sm font-semibold text-[#FFD166]">
                    {issuedViewer.courseName}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-white/55">
                    {formatCourseDuration(issuedViewer.durationMonths)} · Grade{" "}
                    {issuedViewer.grade} · Issue Date{" "}
                    {formatCertificateDate(issuedViewer.issueDate) || "N/A"}
                  </p>
                  {issuedViewer.verifyUrl && (
                    <a
                      href={issuedViewer.verifyUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-flex max-w-full items-center gap-1.5 break-all text-xs font-medium text-[#9BE3D9] underline-offset-4 hover:underline"
                    >
                      <FiExternalLink
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="break-all">{issuedViewer.verifyUrl}</span>
                    </a>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewTarget(issuedViewer)}
                    className={BUTTON_PRIMARY}
                  >
                    <FiEye className="h-4 w-4" aria-hidden="true" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setDownloadTarget(issuedViewer)}
                    className={BUTTON_SECONDARY}
                  >
                    <FiDownload className="h-4 w-4" aria-hidden="true" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrint(issuedViewer)}
                    className={BUTTON_SECONDARY}
                  >
                    <FiPrinter className="h-4 w-4" aria-hidden="true" />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("certificates")}
                    className={BUTTON_SECONDARY}
                  >
                    <FiLayers className="h-4 w-4" aria-hidden="true" />
                    All Certificates
                  </button>
                </div>
              </div>
            )}

            <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-xs leading-relaxed text-white/55">
              <p className="font-semibold text-white/75">Verification link</p>
              <p className="mt-1 break-all">
                {issuedViewer?.verifyUrl ||
                  "The QR verification URL will appear here after a certificate is issued."}
              </p>
            </div>
          </section>
        </div>
      )}

      {activeTab === "certificates" && (
        <section className={CARD_CLASS}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-[Poppins] text-xl font-bold text-white">
                Certificate Records
              </h2>
              <p className="mt-1 text-sm text-white/55">
                Total {certificates.length} certificates, {issuedCount} issued
                and {revokedCount} revoked.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              className={BUTTON_SECONDARY}
            >
              <FiRefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px]">
            <div className="relative">
              <FiSearch
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
                aria-hidden="true"
              />
              <input
                type="search"
                value={certificateSearch}
                onChange={(event) => setCertificateSearch(event.target.value)}
                placeholder="Search certificate no, student, father name, course"
                aria-label="Search certificates"
                className={`${INPUT_CLASS} pl-10`}
              />
            </div>
            <select
              value={certificateStatusFilter}
              onChange={(event) =>
                setCertificateStatusFilter(event.target.value)
              }
              aria-label="Filter certificate status"
              className={SELECT_CLASS}
            >
              <option value="all">All Statuses</option>
              <option value="issued">Issued</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>

          <Message {...actionMessage} />

          {filteredCertificates.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-white/55">
              {certificates.length === 0
                ? "No certificates issued yet. Use the Issue Certificate tab to create the first one."
                : "No certificate matched this search or status filter."}
            </div>
          ) : (
            <div className="mt-5 flex flex-col gap-4">
              {filteredCertificates.map((certificate) => {
                const viewer = toViewerCertificate(
                  certificate,
                  settings?.verificationBaseUrl
                );
                const isIssued = certificate.status === "issued";
                const skills = Array.isArray(viewer.skills)
                  ? viewer.skills
                  : [];
                return (
                  <article
                    key={certificate.id || certificate.certificateNo}
                    className={SUB_CARD_CLASS}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="break-all font-[Poppins] text-lg font-bold text-white">
                          {certificate.certificateNo}
                        </p>
                        <p className="mt-0.5 text-xs text-white/45">
                          Registration No.{" "}
                          {certificate.registrationNo || "N/A"}
                        </p>
                      </div>
                      <StatusBadge status={certificate.status} />
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1.1fr_1fr]">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/40">
                          Student
                        </p>
                        <p className="mt-1 text-base font-semibold text-white">
                          {viewer.fullName || "Not available"}
                        </p>
                        <p className="mt-0.5 text-xs text-white/50">
                          Father&apos;s Name:{" "}
                          {viewer.fatherName || "Not available"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/40">
                          Course
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#FFD166]">
                          {viewer.courseName || "Not available"}
                        </p>
                        <p className="mt-0.5 text-xs text-white/50">
                          {formatCourseDuration(viewer.durationMonths) ||
                            "Duration N/A"}{" "}
                          · Grade {certificate.grade || "N/A"}
                        </p>
                      </div>
                    </div>

                    <dl className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-white/10 bg-black/10 p-3.5 text-xs sm:grid-cols-3">
                      <div>
                        <dt className="text-white/40">Issue Date</dt>
                        <dd className="mt-1 font-medium text-white/80">
                          {formatCertificateDate(certificate.issueDate) || "N/A"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-white/40">Course Start</dt>
                        <dd className="mt-1 font-medium text-white/80">
                          {formatCertificateDate(certificate.courseStartDate) ||
                            "N/A"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-white/40">Course End</dt>
                        <dd className="mt-1 font-medium text-white/80">
                          {formatCertificateDate(certificate.courseEndDate) ||
                            "N/A"}
                        </dd>
                      </div>
                    </dl>

                    {skills.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {skills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-full border border-[#2A9D8F]/30 bg-[#2A9D8F]/10 px-2.5 py-1 text-[11px] text-[#9BE3D9]"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    )}

                    {viewer.verifyUrl && (
                      <a
                        href={viewer.verifyUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 inline-flex max-w-full items-center gap-1.5 break-all text-xs font-medium text-[#9BE3D9] underline-offset-4 hover:underline"
                      >
                        <FiExternalLink
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="break-all">{viewer.verifyUrl}</span>
                      </a>
                    )}

                    {certificate.status === "revoked" && certificate.revokedAt && (
                      <p className="mt-3 rounded-xl border border-[#E63946]/30 bg-[#E63946]/10 px-3 py-2 text-xs text-[#FFB4B9]">
                        Revoked on {formatCertificateDate(certificate.revokedAt)}
                        .
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewTarget(viewer)}
                        className={BUTTON_SECONDARY}
                      >
                        <FiEye className="h-4 w-4" aria-hidden="true" />
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => setDownloadTarget(viewer)}
                        className={BUTTON_SECONDARY}
                      >
                        <FiDownload className="h-4 w-4" aria-hidden="true" />
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrint(viewer)}
                        className={BUTTON_SECONDARY}
                      >
                        <FiPrinter className="h-4 w-4" aria-hidden="true" />
                        Print
                      </button>
                      {isIssued && (
                        <button
                          type="button"
                          onClick={() => {
                            setRevokeTarget(certificate);
                            setRevokeReason("");
                            setRevokeError("");
                          }}
                          className={BUTTON_DANGER}
                        >
                          <FiSlash className="h-4 w-4" aria-hidden="true" />
                          Revoke
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      <DownloadCertificateModal
        open={Boolean(downloadTarget)}
        fullName={downloadTarget?.fullName || ""}
        courseName={downloadTarget?.courseName || ""}
        certificate={downloadTarget || undefined}
        onClose={() => setDownloadTarget(null)}
      />

      {previewTarget && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-[#070B14]/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-preview-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setPreviewTarget(null);
            }
          }}
        >
          <div className="my-auto w-full max-w-4xl rounded-3xl border border-white/15 bg-[#101827] p-5 text-white shadow-[0_30px_90px_rgba(0,0,0,0.6)] sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#F4A261]">
                  Certificate Preview
                </p>
                <h2
                  id="admin-preview-title"
                  className="mt-1 break-all font-[Poppins] text-xl font-bold sm:text-2xl"
                >
                  {previewTarget.certificateNo}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTarget(null)}
                aria-label="Close certificate preview"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/70 transition hover:border-white/25 hover:bg-white/[0.12] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F]"
              >
                <FiX className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4">
              {previewError ? (
                <p
                  role="alert"
                  className="rounded-2xl border border-[#E63946]/40 bg-[#E63946]/10 p-5 text-sm text-[#FFB4B9]"
                >
                  {previewError}
                </p>
              ) : previewSvg ? (
                <div
                  className="w-full overflow-hidden rounded-2xl border border-white/10 bg-white [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
                  style={{ aspectRatio: "841.9 / 595.3" }}
                  dangerouslySetInnerHTML={{ __html: previewSvg }}
                />
              ) : (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] py-16">
                  <LoadingSpinner className="h-7 w-7 text-[#2A9D8F]" />
                  <p className="mt-3 text-xs text-white/55">
                    Rendering preview...
                  </p>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setDownloadTarget(previewTarget);
                  setPreviewTarget(null);
                }}
                className={BUTTON_PRIMARY}
              >
                <FiDownload className="h-4 w-4" aria-hidden="true" />
                Download
              </button>
              <button
                type="button"
                onClick={() => handlePrint(previewTarget)}
                className={BUTTON_SECONDARY}
              >
                <FiPrinter className="h-4 w-4" aria-hidden="true" />
                Print
              </button>
              <button
                type="button"
                onClick={() => setPreviewTarget(null)}
                className={BUTTON_SECONDARY}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {revokeTarget && (
        <div
          className="fixed inset-0 z-[115] flex items-center justify-center overflow-y-auto bg-[#070B14]/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-revoke-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isRevoking) {
              setRevokeTarget(null);
              setRevokeReason("");
              setRevokeError("");
            }
          }}
        >
          <div className="my-auto w-full max-w-lg rounded-3xl border border-[#E63946]/30 bg-[#101827] p-5 text-white shadow-[0_30px_90px_rgba(0,0,0,0.6)] sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FFB4B9]">
                  Revoke Certificate
                </p>
                <h2
                  id="admin-revoke-title"
                  className="mt-1 font-[Poppins] text-xl font-bold sm:text-2xl"
                >
                  {revokeTarget.certificateNo}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-white/55">
                  After revocation, this certificate will show as invalid on
                  public verification. This action cannot be undone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRevokeTarget(null);
                  setRevokeReason("");
                  setRevokeError("");
                }}
                disabled={isRevoking}
                aria-label="Close revoke dialog"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/70 transition hover:border-white/25 hover:bg-white/[0.12] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FiX className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4">
              <FieldLabel htmlFor="admin-revoke-reason">
                Revocation Reason
              </FieldLabel>
              <textarea
                id="admin-revoke-reason"
                rows="3"
                required
                aria-required="true"
                minLength={3}
                maxLength={300}
                value={revokeReason}
                onChange={(event) => setRevokeReason(event.target.value)}
                placeholder="Reason for revoking this certificate"
                disabled={isRevoking}
                className={TEXTAREA_CLASS}
              />
              <p className="mt-1 text-[11px] text-white/45">
                Required. Enter 3 to 300 characters.
              </p>
            </div>

            {revokeError && <Message tone="error" message={revokeError} />}

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleConfirmRevoke}
                disabled={isRevoking}
                className={BUTTON_DANGER}
              >
                {isRevoking ? (
                  <LoadingSpinner className="h-4 w-4" />
                ) : (
                  <FiSlash className="h-4 w-4" aria-hidden="true" />
                )}
                {isRevoking ? "Revoking..." : "Confirm Revoke"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRevokeTarget(null);
                  setRevokeReason("");
                  setRevokeError("");
                }}
                disabled={isRevoking}
                className={BUTTON_SECONDARY}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-[118] flex items-center justify-center overflow-y-auto bg-[#070B14]/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-delete-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isDeleting) {
              setDeleteTarget(null);
              setDeleteError("");
            }
          }}
        >
          <div className="my-auto w-full max-w-lg rounded-3xl border border-[#E63946]/30 bg-[#101827] p-5 text-white shadow-[0_30px_90px_rgba(0,0,0,0.6)] sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FFB4B9]">
                  Delete {deleteTarget.type === "course" ? "Course" : "Student"}
                </p>
                <h2
                  id="admin-delete-title"
                  className="mt-1 break-words font-[Poppins] text-xl font-bold sm:text-2xl"
                >
                  {deleteTarget.label}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-white/55">
                  This record will be permanently removed. Already issued
                  certificates keep their saved certificate snapshots.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError("");
                }}
                disabled={isDeleting}
                aria-label="Close delete dialog"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/70 transition hover:border-white/25 hover:bg-white/[0.12] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FiX className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {deleteError && <Message tone="error" message={deleteError} />}

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className={BUTTON_DANGER}
              >
                {isDeleting ? (
                  <LoadingSpinner className="h-4 w-4" />
                ) : (
                  <FiTrash2 className="h-4 w-4" aria-hidden="true" />
                )}
                {isDeleting ? "Deleting..." : "Delete Permanently"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteError("");
                }}
                disabled={isDeleting}
                className={BUTTON_SECONDARY}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default AdminDashboard;
