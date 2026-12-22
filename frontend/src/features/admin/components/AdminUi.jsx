import {
  FiAlertTriangle,
  FiCheckCircle,
  FiChevronLeft,
  FiChevronRight,
  FiXCircle,
} from "react-icons/fi";
import {
  BUTTON_SECONDARY,
  LABEL_CLASS,
} from "../utils/adminDashboard.utils";

export function FieldLabel({ htmlFor, children, required = true }) {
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

export function Message({ tone, message }) {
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

export function StatusBadge({ status }) {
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

export function PaginationControls({ pagination, isLoading, onPageChange }) {
  if (!pagination) {
    return null;
  }

  const {
    page = 1,
    totalPages = 0,
    total = 0,
    hasNextPage = false,
    hasPreviousPage = false,
  } = pagination;

  if (total === 0) {
    return null;
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
      <p className="text-xs text-white/55">
        Page {page} of {Math.max(totalPages, 1)} · {total} total record
        {total === 1 ? "" : "s"}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={isLoading || !hasPreviousPage}
          className={BUTTON_SECONDARY}
        >
          <FiChevronLeft className="h-4 w-4" aria-hidden="true" />
          Previous
        </button>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={isLoading || !hasNextPage}
          className={BUTTON_SECONDARY}
        >
          Next
          <FiChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function TabPanelMessage({ message, tone = "error" }) {
  if (!message) {
    return null;
  }
  return (
    <p
      role="alert"
      className={`mt-4 rounded-2xl border px-4 py-3 text-xs leading-relaxed ${
        tone === "error"
          ? "border-[#E63946]/40 bg-[#E63946]/10 text-[#FFB4B9]"
          : "border-[#F4A261]/35 bg-[#F4A261]/10 text-[#FFE4BF]"
      }`}
    >
      {message}
    </p>
  );
}
