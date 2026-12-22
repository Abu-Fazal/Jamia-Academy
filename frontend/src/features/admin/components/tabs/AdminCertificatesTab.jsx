import { useState } from "react";
import {
  FiDownload,
  FiExternalLink,
  FiEye,
  FiPrinter,
  FiRefreshCw,
  FiSearch,
  FiSlash,
} from "react-icons/fi";
import { LoadingSpinner } from "../../../certificate/components/LoadingSpinner";
import { DownloadCertificateModal } from "../../../certificate/components/DownloadCertificateModal";
import {
  formatCertificateDate,
  formatCourseDuration,
} from "../../../certificate/utils/certificateDisplay";
import { printCertificate } from "../../../certificate/utils/certificateExport";
import {
  revokeAdminCertificate,
  toViewerCertificate,
} from "../../utils/adminApi";
import {
  BUTTON_DANGER,
  BUTTON_SECONDARY,
  CARD_CLASS,
  INPUT_CLASS,
  SELECT_CLASS,
  SUB_CARD_CLASS,
  getErrorMessage,
  normalizeDisplayText,
} from "../../utils/adminDashboard.utils";
import {
  CertificatePreviewModal,
  ConfirmDialog,
  RevokeReasonField,
} from "../AdminDialogs";
import {
  Message,
  PaginationControls,
  StatusBadge,
} from "../AdminUi";

export function AdminCertificatesTab({
  token,
  resource,
  settings,
  handleApiError,
  statusFilter,
  onStatusFilterChange,
  onCertificateUpdated,
}) {
  const [actionMessage, setActionMessage] = useState({
    tone: "",
    message: "",
  });
  const [downloadTarget, setDownloadTarget] = useState(null);
  const [previewTarget, setPreviewTarget] = useState(null);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revokeError, setRevokeError] = useState("");
  const [isRevoking, setIsRevoking] = useState(false);

  const handlePrint = async (viewer) => {
    if (!viewer) {
      return;
    }
    if (viewer.status === "revoked") {
      setActionMessage({
        tone: "error",
        message: "Revoked certificates cannot be printed.",
      });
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
  };

  const handleOpenDownload = (viewer) => {
    if (viewer.status === "revoked") {
      setActionMessage({
        tone: "error",
        message: "Revoked certificates cannot be downloaded.",
      });
      return;
    }
    setDownloadTarget(viewer);
  };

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

      resource.replaceItem(updated);
      onCertificateUpdated(updated);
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

  const items = resource.items || [];
  const issuedOnPage = items.filter(
    (certificate) => certificate.status === "issued"
  ).length;
  const revokedOnPage = items.length - issuedOnPage;

  return (
    <section className={CARD_CLASS}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-[Poppins] text-xl font-bold text-white">
            Certificate Records
          </h2>
          <p className="mt-1 text-sm text-white/55">
            {resource.total} certificate records match the current filters.
            This page shows {items.length} records, {issuedOnPage} issued and{" "}
            {revokedOnPage} revoked.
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

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px]">
        <div className="relative">
          <FiSearch
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40"
            aria-hidden="true"
          />
          <input
            type="search"
            value={resource.searchInput}
            onChange={(event) => resource.setSearchInput(event.target.value)}
            placeholder="Search certificate no, student, father name, course"
            aria-label="Search certificates"
            className={`${INPUT_CLASS} pl-10`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(event) => onStatusFilterChange(event.target.value)}
          aria-label="Filter certificate status"
          className={SELECT_CLASS}
        >
          <option value="all">All Statuses</option>
          <option value="issued">Issued</option>
          <option value="revoked">Revoked</option>
        </select>
      </div>

      <Message {...actionMessage} />
      {resource.error ? <Message tone="error" message={resource.error} /> : null}

      {resource.isLoading && items.length === 0 ? (
        <div className="mt-5 flex items-center justify-center rounded-2xl border border-white/10 bg-white/[0.03] py-12">
          <LoadingSpinner className="h-6 w-6 text-[#2A9D8F]" />
        </div>
      ) : items.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-white/55">
          {resource.searchInput.trim() || statusFilter !== "all"
            ? "No certificate matched this search or status filter."
            : "No certificates issued yet. Use the Issue Certificate tab to create the first one."}
        </div>
      ) : (
        <div className="mt-5 flex flex-col gap-4">
          {items.map((certificate) => {
            const viewer = toViewerCertificate(
              certificate,
              settings?.verificationBaseUrl
            );
            const isIssued = certificate.status === "issued";
            const isRevoked = certificate.status === "revoked";
            const skills = Array.isArray(viewer.skills) ? viewer.skills : [];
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
                      Registration No. {certificate.registrationNo || "N/A"}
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

                {isRevoked && certificate.revokedAt && (
                  <p className="mt-3 rounded-xl border border-[#E63946]/30 bg-[#E63946]/10 px-3 py-2 text-xs text-[#FFB4B9]">
                    Revoked on {formatCertificateDate(certificate.revokedAt)}.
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
                    onClick={() => handleOpenDownload(viewer)}
                    disabled={isRevoked}
                    className={BUTTON_SECONDARY}
                  >
                    <FiDownload className="h-4 w-4" aria-hidden="true" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrint(viewer)}
                    disabled={isRevoked}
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

      <PaginationControls
        pagination={resource.pagination}
        isLoading={resource.isLoading}
        onPageChange={resource.setPage}
      />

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
          setPreviewTarget(null);
          handleOpenDownload(target);
        }}
        onPrint={(target) => handlePrint(target)}
      />
      <ConfirmDialog
        open={Boolean(revokeTarget)}
        eyebrow="Revoke Certificate"
        title={revokeTarget?.certificateNo || ""}
        description="After revocation, this certificate will show as invalid on public verification. This action cannot be undone."
        error={revokeError}
        isSubmitting={isRevoking}
        confirmLabel="Confirm Revoke"
        busyLabel="Revoking..."
        onConfirm={handleConfirmRevoke}
        onClose={() => {
          if (isRevoking) {
            return;
          }
          setRevokeTarget(null);
          setRevokeReason("");
          setRevokeError("");
        }}
      >
        <RevokeReasonField
          value={revokeReason}
          onChange={(event) => setRevokeReason(event.target.value)}
          disabled={isRevoking}
        />
      </ConfirmDialog>
    </section>
  );
}
