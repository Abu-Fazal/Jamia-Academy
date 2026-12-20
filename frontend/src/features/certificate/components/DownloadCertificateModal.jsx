import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiCheck, FiDownload, FiPrinter, FiX } from "react-icons/fi";
import { useLockBodyScroll } from "../../../shared/hooks/useLockBodyScroll";
import { LoadingSpinner } from "./LoadingSpinner";
import {
  CERTIFICATE_FORMATS,
  DEFAULT_CERTIFICATE_FORMAT,
  buildCertificateFileName,
  downloadCertificate,
  printCertificate,
} from "../utils/certificateExport";

export function DownloadCertificateModal({
  open,
  fullName,
  courseName,
  certificate,
  onClose,
}) {
  const [selectedFormat, setSelectedFormat] = useState(
    DEFAULT_CERTIFICATE_FORMAT
  );
  const [isDownloading, setIsDownloading] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [error, setError] = useState("");
  const panelRef = useRef(null);
  const isBusy = isDownloading || isPrinting;

  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return undefined;

    setSelectedFormat(DEFAULT_CERTIFICATE_FORMAT);
    setError("");
    setIsDownloading(false);
    setIsPrinting(false);

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const focusTimer = window.setTimeout(() => {
      panelRef.current?.focus();
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      if (previousFocus && document.contains(previousFocus)) {
        previousFocus.focus();
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const handleEscape = (event) => {
      if (event.key === "Escape" && !isBusy) {
        event.preventDefault();
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isBusy, onClose, open]);

  if (!open) return null;

  const activeFormat =
    CERTIFICATE_FORMATS.find((format) => format.id === selectedFormat) ||
    CERTIFICATE_FORMATS[0];
  const fileName = buildCertificateFileName(
    certificate?.fullName || fullName,
    activeFormat.extension
  );

  const handlePanelKeyDown = (event) => {
    if (event.key !== "Tab") return;
    const panel = panelRef.current;
    if (!panel) return;

    const focusable = panel.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), a[href]'
    );
    if (!focusable.length) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (
      event.shiftKey &&
      (document.activeElement === first || document.activeElement === panel)
    ) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const handleDownload = async () => {
    if (isBusy) return;

    setIsDownloading(true);
    setError("");

    try {
      await downloadCertificate({
        fullName,
        courseName,
        certificate,
        format: selectedFormat,
      });
      setIsDownloading(false);
      onClose();
    } catch (downloadError) {
      setError(
        downloadError instanceof Error
          ? downloadError.message
          : "Unable to download the certificate. Please try again."
      );
      setIsDownloading(false);
    }
  };

  const handlePrint = async () => {
    if (isBusy) return;

    setIsPrinting(true);
    setError("");

    try {
      await printCertificate({
        fullName,
        courseName,
        certificate,
      });
      setIsPrinting(false);
    } catch (printError) {
      setError(
        printError instanceof Error
          ? printError.message
          : "Unable to print the certificate. Please try again."
      );
      setIsPrinting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-[#070B14]/80 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isBusy) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="download-certificate-title"
        aria-busy={isBusy}
        tabIndex={-1}
        onKeyDown={handlePanelKeyDown}
        className="relative my-auto w-full max-w-[460px] rounded-3xl border border-white/15 bg-[#141B2D] p-5 text-white shadow-[0_28px_80px_rgba(0,0,0,0.55)] outline-none sm:p-6"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={isBusy}
          aria-label="Close download options"
          className="absolute right-4 top-4 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-white/70 transition hover:border-white/25 hover:bg-white/[0.12] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <FiX className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-start gap-3 pr-10">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#2A9D8F]/35 bg-[#2A9D8F]/15 text-[#2A9D8F]">
            <FiDownload className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="download-certificate-title"
              className="font-[Poppins] text-lg font-bold text-white sm:text-xl"
            >
              Download Certificate
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-white/60 sm:text-sm">
              Choose a file format. PNG is selected by default.
            </p>
          </div>
        </div>

        <div
          role="radiogroup"
          aria-label="Certificate file format"
          className="mt-5 grid grid-cols-2 gap-2.5"
        >
          {CERTIFICATE_FORMATS.map((format) => {
            const isSelected = selectedFormat === format.id;
            return (
              <label
                key={format.id}
                className={`relative flex flex-col gap-1 rounded-2xl border p-3.5 transition-all duration-200 ${
                  isSelected
                    ? "border-[#2A9D8F] bg-[#2A9D8F]/15 shadow-[0_0_0_1px_rgba(42,157,143,0.45)]"
                    : "border-white/10 bg-white/[0.04] hover:border-white/25 hover:bg-white/[0.07]"
                } ${
                  isBusy
                    ? "cursor-not-allowed opacity-60"
                    : "cursor-pointer"
                }`}
              >
                <input
                  type="radio"
                  name="certificate-format"
                  value={format.id}
                  checked={isSelected}
                  disabled={isBusy}
                  onChange={() => {
                    setSelectedFormat(format.id);
                    setError("");
                  }}
                  className="sr-only"
                />
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">
                    {format.label}
                  </span>
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                      isSelected
                        ? "border-[#2A9D8F] bg-[#2A9D8F] text-white"
                        : "border-white/25"
                    }`}
                  >
                    {isSelected && (
                      <FiCheck className="h-3 w-3" aria-hidden="true" />
                    )}
                  </span>
                </span>
                <span className="text-[11px] leading-snug text-white/55">
                  {format.description}
                </span>
              </label>
            );
          })}
        </div>

        <p className="mt-4 truncate rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-[11px] text-white/55">
          File: <span className="font-semibold text-white/85">{fileName}</span>
        </p>

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-[#E63946]/40 bg-[#E63946]/10 px-3.5 py-2.5 text-xs leading-relaxed text-[#FFB4B9]"
          >
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            disabled={isBusy}
            className="flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#0d1420] shadow-[0_4px_24px_rgba(255,255,255,0.22)] transition-all duration-300 hover:scale-[1.01] hover:shadow-[0_0_0_1px_rgba(255,255,255,0.5),0_12px_36px_rgba(255,255,255,0.3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:scale-100"
          >
            {isDownloading ? (
              <>
                <LoadingSpinner className="h-4 w-4" />
                Preparing Certificate...
              </>
            ) : (
              <>
                <FiDownload className="h-4 w-4" aria-hidden="true" />
                Download {activeFormat.label}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={isBusy}
            className="flex h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 text-sm font-medium text-white transition-all duration-200 hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isPrinting ? (
              <>
                <LoadingSpinner className="h-4 w-4" />
                Preparing Print...
              </>
            ) : (
              <>
                <FiPrinter className="h-4 w-4" aria-hidden="true" />
                Print Certificate
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="flex h-[44px] w-full cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/[0.06] px-5 text-sm font-medium text-white transition-all duration-200 hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default DownloadCertificateModal;
