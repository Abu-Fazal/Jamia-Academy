import { useState } from "react";
import {
  FiEdit2,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSearch,
  FiTrash2,
} from "react-icons/fi";
import { LoadingSpinner } from "../../../certificate/components/LoadingSpinner";
import { formatCourseDuration } from "../../../certificate/utils/certificateDisplay";
import {
  createAdminCourse,
  deleteAdminCourse,
  updateAdminCourse,
} from "../../utils/adminApi";
import {
  BUTTON_DANGER,
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  CARD_CLASS,
  INPUT_CLASS,
  SUB_CARD_CLASS,
  TEXTAREA_CLASS,
  createInitialCourseForm,
  validateCourseInput,
} from "../../utils/adminDashboard.utils";
import { ConfirmDialog } from "../AdminDialogs";
import { FieldLabel, Message, PaginationControls } from "../AdminUi";

export function AdminCoursesTab({ token, resource, handleApiError }) {
  const [courseForm, setCourseForm] = useState(createInitialCourseForm);
  const [editingCourseId, setEditingCourseId] = useState("");
  const [courseMessage, setCourseMessage] = useState({
    tone: "",
    message: "",
  });
  const [isSavingCourse, setIsSavingCourse] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const resetCourseForm = () => {
    setEditingCourseId("");
    setCourseForm(createInitialCourseForm());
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
    document
      .getElementById("admin-course-form")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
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
        setCourseMessage({
          tone: "success",
          message: `Course ${updated.name} updated successfully.`,
        });
      } else {
        const created = await createAdminCourse(token, validation.values);
        if (!created) {
          throw new Error("Course create response was empty.");
        }
        setCourseMessage({
          tone: "success",
          message: `Course ${created.name} created successfully.`,
        });
      }

      resetCourseForm();
      resource.reload();
    } catch (error) {
      const message = handleApiError(error, "Unable to save course.");
      if (message) {
        setCourseMessage({ tone: "error", message });
      }
    } finally {
      setIsSavingCourse(false);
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
      await deleteAdminCourse(token, target.id);
      if (editingCourseId === target.id) {
        resetCourseForm();
      }
      setDeleteTarget(null);
      resource.reload();
      setCourseMessage({
        tone: "success",
        message: `Course ${target.label} deleted successfully.`,
      });
    } catch (error) {
      const message = handleApiError(error, "Unable to delete course.");
      if (message) {
        setDeleteError(message);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.9fr_1.1fr]">
      <section id="admin-course-form" className={CARD_CLASS}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-[Poppins] text-xl font-bold text-white">
              {editingCourseId ? "Edit Course Master" : "Add Course Master"}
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
              <FieldLabel htmlFor="admin-course-name">Course Name</FieldLabel>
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
              <FieldLabel htmlFor="admin-course-code">Course Code</FieldLabel>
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
              Separate skills with a comma or new line. Maximum 30 skills, each
              up to 120 characters.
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
              {resource.total} courses available for certificate issuance.
            </p>
          </div>
          <button
            type="button"
            onClick={resource.reload}
            disabled={resource.isLoading}
            className={BUTTON_SECONDARY}
          >
            <FiRefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </button>
        </div>

        <div className="relative mt-4">
          <FiSearch
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
            aria-hidden="true"
          />
          <input
            type="search"
            value={resource.searchInput}
            onChange={(event) => resource.setSearchInput(event.target.value)}
            placeholder="Search courses by name, display name, or code"
            aria-label="Search courses"
            className={`${INPUT_CLASS} pl-10`}
          />
        </div>
        <p className="mt-1 text-[11px] text-white/45">
          Showing {resource.items.length} of {resource.total} courses.
        </p>
        {resource.error ? <Message tone="error" message={resource.error} /> : null}

        {resource.isLoading && resource.items.length === 0 ? (
          <div className="mt-5 flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] py-10">
            <LoadingSpinner className="h-6 w-6 text-[#2A9D8F]" />
          </div>
        ) : resource.items.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm leading-relaxed text-white/55">
            {resource.searchInput.trim()
              ? "No courses matched this search."
              : "No courses yet. Add a course master before issuing certificates."}
          </p>
        ) : (
          <ul className="mt-4 flex max-h-[720px] flex-col gap-3 overflow-y-auto pr-1">
            {resource.items.map((course) => (
              <li key={course.id || course.code} className={SUB_CARD_CLASS}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {course.displayName || course.name}
                    </p>
                    <p className="mt-1 text-xs text-white/50">
                      {course.name} · {course.code} ·{" "}
                      {formatCourseDuration(course.durationMonths) ||
                        "Duration N/A"}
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

        <PaginationControls
          pagination={resource.pagination}
          isLoading={resource.isLoading}
          onPageChange={resource.setPage}
        />
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        eyebrow="Delete Course"
        title={deleteTarget?.label || ""}
        description="Courses with issued or revoked certificates cannot be deleted. Already issued certificates keep their saved snapshots."
        error={deleteError}
        isSubmitting={isDeleting}
        confirmLabel="Delete Permanently"
        busyLabel="Deleting..."
        onConfirm={handleConfirmDelete}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError("");
        }}
      />
    </div>
  );
}
