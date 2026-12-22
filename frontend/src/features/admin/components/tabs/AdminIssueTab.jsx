import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiAward,
  FiDownload,
  FiExternalLink,
  FiEye,
  FiLayers,
  FiMail,
  FiPrinter,
  FiSearch,
} from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa";
import { LoadingSpinner } from "../../../certificate/components/LoadingSpinner";
import { DownloadCertificateModal } from "../../../certificate/components/DownloadCertificateModal";
import {
  formatCertificateDate,
  formatCourseDuration,
} from "../../../certificate/utils/certificateDisplay";
import { printCertificate } from "../../../certificate/utils/certificateExport";
import {
  issueAdminCertificate,
  listAdminCourses,
  listAdminStudents,
  toViewerCertificate,
} from "../../utils/adminApi";
import {
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  CARD_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  MAX_STUDENT_OPTIONS,
  SELECT_CLASS,
  addMonthsUtc,
  createInitialIssueForm,
  getErrorMessage,
  parseDateOnlyUtc,
  toDateInputValue,
  validateIssueInput,
} from "../../utils/adminDashboard.utils";
import { CertificatePreviewModal } from "../AdminDialogs";
import {
  FieldLabel,
  Message,
  StatusBadge,
  TabPanelMessage,
} from "../AdminUi";

async function loadAllCourses(token, signal) {
  const courses = [];
  for (let page = 1; page <= 10; page += 1) {
    const result = await listAdminCourses(
      token,
      { page, limit: 100 },
      signal
    );
    courses.push(...result.items);
    if (!result.pagination?.hasNextPage) {
      break;
    }
  }
  return courses;
}

export function AdminIssueTab({
  token,
  handleApiError,
  hasSettings,
  setActiveTab,
  issuedCertificate,
  onIssued,
  settings,
}) {
  const [issueForm, setIssueForm] = useState(createInitialIssueForm);
  const [issueMessage, setIssueMessage] = useState({
    tone: "",
    message: "",
  });
  const [isIssuing, setIsIssuing] = useState(false);

  const [issueCourses, setIssueCourses] = useState([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);
  const [coursesError, setCoursesError] = useState("");

  const [studentSearch, setStudentSearch] = useState("");
  const [debouncedStudentSearch, setDebouncedStudentSearch] = useState("");
  const [issueStudents, setIssueStudents] = useState([]);
  const [studentTotal, setStudentTotal] = useState(0);
  const [studentCache, setStudentCache] = useState({});
  const [isLoadingStudents, setIsLoadingStudents] = useState(true);
  const [studentsError, setStudentsError] = useState("");

  const [downloadTarget, setDownloadTarget] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    setIsLoadingCourses(true);
    setCoursesError("");

    loadAllCourses(token, controller.signal)
      .then((courses) => {
        if (isActive) {
          setIssueCourses(courses);
        }
      })
      .catch((error) => {
        if (!isActive || error?.name === "AbortError") {
          return;
        }
        const message = handleApiError(error, "Unable to load courses.");
        if (message) {
          setCoursesError(message);
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoadingCourses(false);
        }
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [handleApiError, token]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedStudentSearch(studentSearch.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [studentSearch]);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    setIsLoadingStudents(true);
    setStudentsError("");

    listAdminStudents(
      token,
      { page: 1, limit: MAX_STUDENT_OPTIONS, search: debouncedStudentSearch },
      controller.signal
    )
      .then((result) => {
        if (!isActive) {
          return;
        }
        setIssueStudents(result.items);
        setStudentTotal(Number(result.pagination?.total) || result.items.length);
        setStudentCache((previous) => {
          const next = { ...previous };
          for (const student of result.items) {
            if (student?.id) {
              next[student.id] = student;
            }
          }
          return next;
        });
      })
      .catch((error) => {
        if (!isActive || error?.name === "AbortError") {
          return;
        }
        const message = handleApiError(error, "Unable to load students.");
        if (message) {
          setStudentsError(message);
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoadingStudents(false);
        }
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [debouncedStudentSearch, handleApiError, token]);

  const studentOptions = useMemo(() => {
    const selected = issueForm.studentId
      ? studentCache[issueForm.studentId]
      : null;
    if (
      selected &&
      !issueStudents.some((student) => student.id === selected.id)
    ) {
      return [selected, ...issueStudents];
    }
    return issueStudents;
  }, [issueForm.studentId, issueStudents, studentCache]);

  const selectedIssueCourse = useMemo(
    () => issueCourses.find((course) => course.id === issueForm.courseId) || null,
    [issueCourses, issueForm.courseId]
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

  const canIssue =
    hasSettings &&
    issueCourses.length > 0 &&
    (studentOptions.length > 0 || studentTotal > 0);

  const handleIssueCertificate = async (event) => {
    event.preventDefault();
    if (isIssuing) {
      return;
    }

    const validation = validateIssueInput({
      form: issueForm,
      students: studentOptions,
      courses: issueCourses,
    });
    if (validation.error) {
      setIssueMessage({ tone: "error", message: validation.error });
      return;
    }

    setIsIssuing(true);
    setIssueMessage({ tone: "", message: "" });
    setActionError("");

    try {
      const created = await issueAdminCertificate(token, validation.values);
      if (!created) {
        throw new Error("Certificate issue response was empty.");
      }

      onIssued(created);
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
    setActionError("");
    try {
      await printCertificate({
        fullName: viewer.fullName,
        courseName: viewer.courseName,
        certificate: viewer,
      });
    } catch (error) {
      setActionError(getErrorMessage(error, "Unable to print certificate."));
    }
  }, []);

  const shareText = issuedViewer?.verifyUrl
    ? `Certificate ${issuedViewer.certificateNo} for ${issuedViewer.fullName} (${issuedViewer.courseName}) can be verified here: ${issuedViewer.verifyUrl}`
    : "";
  const whatsappShareUrl = shareText
    ? `https://wa.me/?text=${encodeURIComponent(shareText)}`
    : "";
  const emailShareUrl = shareText
    ? `mailto:?subject=${encodeURIComponent(
        `Certificate verification: ${issuedViewer.certificateNo}`
      )}&body=${encodeURIComponent(shareText)}`
    : "";

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.15fr_0.85fr]">
      <section className={CARD_CLASS}>
        <h2 className="font-[Poppins] text-xl font-bold text-white">
          Issue New Certificate
        </h2>
        <p className="mt-1 text-sm text-white/55">
          Select a student and course. The backend calculates the course end
          date, certificate number, and verification token.
        </p>

        {!canIssue && (
          <div className="mt-4 rounded-2xl border border-[#F4A261]/35 bg-[#F4A261]/10 p-4 text-xs leading-relaxed text-[#FFE4BF]">
            {!hasSettings && (
              <p>
                Institute settings are missing. Save the registration number and
                certificate prefix first.{" "}
                <button
                  type="button"
                  onClick={() => setActiveTab("settings")}
                  className="font-semibold text-[#FFD166] underline underline-offset-2"
                >
                  Open Settings
                </button>
              </p>
            )}
            {!isLoadingCourses && issueCourses.length === 0 && (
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
            {!isLoadingStudents && studentOptions.length === 0 && studentTotal === 0 && (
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

        <TabPanelMessage message={coursesError} />
        <TabPanelMessage message={studentsError} />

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
                disabled={isIssuing}
                className={`${INPUT_CLASS} pl-10`}
              />
            </div>
            <p className="mt-1 text-[11px] text-white/45">
              {isLoadingStudents
                ? "Searching students on the server..."
                : `Showing ${issueStudents.length} of ${studentTotal} matching students. Up to ${MAX_STUDENT_OPTIONS} matches are listed per query.`}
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
              disabled={isIssuing || studentOptions.length === 0}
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
                disabled={isIssuing || issueCourses.length === 0}
                className={SELECT_CLASS}
              >
                <option value="">Select course</option>
                {issueCourses.map((course) => (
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
              <FieldLabel htmlFor="admin-issue-date">Issue Date</FieldLabel>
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

            {whatsappShareUrl && (
              <div className="mt-3 flex flex-wrap gap-2">
                <a
                  href={whatsappShareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={BUTTON_SECONDARY}
                >
                  <FaWhatsapp className="h-4 w-4" aria-hidden="true" />
                  Share on WhatsApp
                </a>
                <a href={emailShareUrl} className={BUTTON_SECONDARY}>
                  <FiMail className="h-4 w-4" aria-hidden="true" />
                  Share by Email
                </a>
              </div>
            )}
            {actionError ? <Message tone="error" message={actionError} /> : null}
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

      <DownloadCertificateModal
        open={Boolean(downloadTarget)}
        fullName={downloadTarget?.fullName || ""}
        courseName={downloadTarget?.courseName || ""}
        certificate={downloadTarget || undefined}
        onClose={() => setDownloadTarget(null)}
      />
      <CertificatePreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
        onDownload={(target) => {
          setDownloadTarget(target);
          setPreviewTarget(null);
        }}
        onPrint={(target) => handlePrint(target)}
      />
    </div>
  );
}
