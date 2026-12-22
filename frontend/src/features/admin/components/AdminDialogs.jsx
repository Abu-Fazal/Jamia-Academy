import { useEffect, useState } from "react";
import {
  FiAlertTriangle,
  FiDownload,
  FiPrinter,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import { LoadingSpinner } from "../../certificate/components/LoadingSpinner";
import { buildCertificateSvg } from "../../certificate/utils/certificateTemplate";
import {
  BUTTON_DANGER,
  BUTTON_PRIMARY,
  BUTTON_SECONDARY,
  TEXTAREA_CLASS,
} from "../utils/adminDashboard.utils";
import { Message } from "./AdminUi";

export function ConfirmDialog({
  open,
  eyebrow,
  title,
  description,
  error = "",
  isSubmitting = false,
  confirmLabel = "Confirm",
  busyLabel = "Working...",
  onConfirm,
  onClose,
  children,
}) {
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !isSubmitting) {
        onClose?.();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isSubmitting, onClose, open]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[118] flex items-center justify-center overflow-y-auto bg-[#070B14]/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-confirm-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose?.();
        }
      }}
    >
      <div className="my-auto w-full max-w-lg rounded-3xl border border-[#E63946]/30 bg-[#101827] p-5 text-white shadow-[0_30px_90px_rgba(0,0,0,0.6)] sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#FFB4B9]">
              {eyebrow}
            </p>
            <h2
              id="admin-confirm-title"
              className="mt-1 break-words font-[Poppins] text-xl font-bold sm:text-2xl"
            >
              {title}
            </h2>
            {description ? (
              <p className="mt-1 text-xs leading-relaxed text-white/55">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close dialog"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/70 transition hover:border-white/25 hover:bg-white/[0.12] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FiX className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {children ? <div className="mt-4">{children}</div> : null}
        {error ? <Message tone="error" message={error} /> : null}

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className={BUTTON_DANGER}
          >
            {isSubmitting ? (
              <LoadingSpinner className="h-4 w-4" />
            ) : confirmLabel.toLowerCase().includes("delete") ? (
              <FiTrash2 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <FiAlertTriangle className="h-4 w-4" aria-hidden="true" />
            )}
            {isSubmitting ? busyLabel : confirmLabel}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className={BUTTON_SECONDARY}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export function RevokeReasonField({ value, onChange, disabled }) {
  return (
    <div>
      <label
        htmlFor="admin-revoke-reason"
        className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.12em] text-white/55"
      >
        Revocation Reason
        <span aria-hidden="true" className="ml-1 text-[#FF8A8A]">
          *
        </span>
      </label>
      <textarea
        id="admin-revoke-reason"
        rows="3"
        required
        aria-required="true"
        minLength={3}
        maxLength={300}
        value={value}
        onChange={onChange}
        placeholder="Reason for revoking this certificate"
        disabled={disabled}
        className={TEXTAREA_CLASS}
      />
      <p className="mt-1 text-[11px] text-white/45">
        Required. Enter 3 to 300 characters.
      </p>
    </div>
  );
}

export function CertificatePreviewModal({
  target,
  onClose,
  onDownload,
  onPrint,
}) {
  const [previewSvg, setPreviewSvg] = useState("");
  const [previewError, setPreviewError] = useState("");

  useEffect(() => {
    if (!target) {
      setPreviewSvg("");
      setPreviewError("");
      return undefined;
    }

    let isActive = true;
    setPreviewSvg("");
    setPreviewError("");

    buildCertificateSvg({
      fullName: target.fullName,
      courseName: target.courseName,
      certificate: target,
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
  }, [target]);

  useEffect(() => {
    if (!target) {
      return undefined;
    }
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose?.();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose, target]);

  if (!target) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-[#070B14]/85 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-preview-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose?.();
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
              {target.certificateNo}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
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
            onClick={() => onDownload?.(target)}
            className={BUTTON_PRIMARY}
          >
            <FiDownload className="h-4 w-4" aria-hidden="true" />
            Download
          </button>
          <button
            type="button"
            onClick={() => onPrint?.(target)}
            className={BUTTON_SECONDARY}
          >
            <FiPrinter className="h-4 w-4" aria-hidden="true" />
            Print
          </button>
          <button
            type="button"
            onClick={onClose}
            className={BUTTON_SECONDARY}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
