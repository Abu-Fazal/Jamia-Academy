import { useState } from "react";
import {
  FiEdit2,
  FiRefreshCw,
  FiSave,
  FiSearch,
  FiTrash2,
  FiUserPlus,
  FiUsers,
} from "react-icons/fi";
import { LoadingSpinner } from "../../../certificate/components/LoadingSpinner";
import {
  createAdminStudent,
  deleteAdminStudent,
  updateAdminStudent,
} from "../../utils/adminApi";
import {
  BUTTON_DANGER,
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  CARD_CLASS,
  INPUT_CLASS,
  SUB_CARD_CLASS,
  createInitialStudentForm,
  validateStudentInput,
} from "../../utils/adminDashboard.utils";
import { ConfirmDialog } from "../AdminDialogs";
import { FieldLabel, Message, PaginationControls } from "../AdminUi";

export function AdminStudentsTab({ token, resource, handleApiError }) {
  const [studentForm, setStudentForm] = useState(createInitialStudentForm);
  const [editingStudentId, setEditingStudentId] = useState("");
  const [studentMessage, setStudentMessage] = useState({
    tone: "",
    message: "",
  });
  const [isSavingStudent, setIsSavingStudent] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const resetStudentForm = () => {
    setEditingStudentId("");
    setStudentForm(createInitialStudentForm());
  };

  const handleEditStudent = (student) => {
    setEditingStudentId(student.id || "");
    setStudentForm({
      fullName: student.fullName || "",
      fatherName: student.fatherName || "",
    });
    setStudentMessage({ tone: "", message: "" });
    document
      .getElementById("admin-student-form")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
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
        setStudentMessage({
          tone: "success",
          message: `Certificate student ${updated.fullName} updated successfully.`,
        });
      } else {
        const created = await createAdminStudent(token, validation.values);
        if (!created) {
          throw new Error("Student create response was empty.");
        }
        setStudentMessage({
          tone: "success",
          message: `${created.fullName} added to certificate students.`,
        });
      }

      resetStudentForm();
      resource.reload();
    } catch (error) {
      const message = handleApiError(error, "Unable to save student.");
      if (message) {
        setStudentMessage({ tone: "error", message });
      }
    } finally {
      setIsSavingStudent(false);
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
      await deleteAdminStudent(token, target.id);
      if (editingStudentId === target.id) {
        resetStudentForm();
      }
      setDeleteTarget(null);
      resource.reload();
      setStudentMessage({
        tone: "success",
        message: `Student ${target.label} deleted successfully.`,
      });
    } catch (error) {
      const message = handleApiError(error, "Unable to delete student.");
      if (message) {
        setDeleteError(message);
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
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
              Student name and father name are saved as certificate snapshots
              when a certificate is issued.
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
              {resource.total} certificate students available
            </p>
            <p className="mt-1 text-xs text-white/50">
              Search, edit, or remove students from the directory on the right.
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
              Showing {resource.items.length} of {resource.total} students.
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
            placeholder="Search students by name or father name"
            aria-label="Search certificate students"
            className={`${INPUT_CLASS} pl-10`}
          />
        </div>
        {resource.error ? <Message tone="error" message={resource.error} /> : null}

        {resource.isLoading && resource.items.length === 0 ? (
          <div className="mt-5 flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] py-10">
            <LoadingSpinner className="h-6 w-6 text-[#2A9D8F]" />
          </div>
        ) : resource.items.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm leading-relaxed text-white/55">
            {resource.searchInput.trim()
              ? "No students matched this search."
              : "No certificate students yet. Add the first student using the form."}
          </p>
        ) : (
          <ul className="mt-4 flex max-h-[720px] flex-col gap-3 overflow-y-auto pr-1">
            {resource.items.map((student) => (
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

        <PaginationControls
          pagination={resource.pagination}
          isLoading={resource.isLoading}
          onPageChange={resource.setPage}
        />
      </section>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        eyebrow="Delete Student"
        title={deleteTarget?.label || ""}
        description="Students with issued or revoked certificates cannot be deleted. Already issued certificates keep their saved snapshots."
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
