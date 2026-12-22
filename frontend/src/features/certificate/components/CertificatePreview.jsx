import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";
import { FiDownload, FiPrinter, FiRefreshCw } from "react-icons/fi";
import { LoadingSpinner } from "./LoadingSpinner";
import { DownloadCertificateModal } from "./DownloadCertificateModal";
import {
  CERTIFICATE_HEIGHT,
  CERTIFICATE_WIDTH,
  buildCertificateSvg,
} from "../utils/certificateTemplate";
import { printCertificate } from "../utils/certificateExport";

export function CertificatePreview({
  fullName,
  courseName,
  certificate,
  className = "",
}) {
  const reactId = useId();
  const prefix = `ja-cert-${reactId.replace(/[^A-Za-z0-9]/g, "") || "preview"}`;
  const [svgMarkup, setSvgMarkup] = useState("");
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let isActive = true;
    setHasError(false);
    setSvgMarkup("");

    buildCertificateSvg({
      fullName,
      courseName,
      certificate,
      idPrefix: prefix,
      embedAssets: false,
    })
      .then((markup) => {
        if (isActive) {
          setSvgMarkup(markup);
        }
      })
      .catch(() => {
        if (isActive) {
          setSvgMarkup("");
          setHasError(true);
        }
      });

    return () => {
      isActive = false;
    };
  }, [certificate, courseName, fullName, prefix]);

  return (
    <div className={`w-full ${className}`}>
      <div
        className="relative w-full overflow-hidden rounded-[6px] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.38),0_4px_14px_rgba(0,0,0,0.22)] ring-1 ring-black/10"
        style={{ aspectRatio: `${CERTIFICATE_WIDTH} / ${CERTIFICATE_HEIGHT}` }}
      >
        {hasError ? (
          <div
            role="alert"
            className="flex h-full w-full items-center justify-center px-6 text-center text-sm font-medium text-[#806000]"
          >
            Unable to render the certificate preview.
          </div>
        ) : svgMarkup ? (
          <div
            className="h-full w-full [&>svg]:block [&>svg]:h-full [&>svg]:w-full"
            dangerouslySetInnerHTML={{ __html: svgMarkup }}
          />
        ) : (
          <div
            role="status"
            aria-live="polite"
            className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#806000]"
          >
            <LoadingSpinner className="h-7 w-7 text-[#806000]" />
            <span className="text-xs font-medium">Rendering certificate...</span>
          </div>
        )}
      </div>
    </div>
  );
}

export function CertificateActions({
  fullName,
  courseName,
  certificate,
  className = "",
}) {
  const [isPrinting, setIsPrinting] = useState(false);
  const [isDownloadOpen, setIsDownloadOpen] = useState(false);
  const [error, setError] = useState("");
  const isRevoked = String(certificate?.status || "").toLowerCase() === "revoked";

  const handleOpenDownload = () => {
    if (isRevoked) {
      setError(
        "This certificate has been revoked and cannot be downloaded."
      );
      return;
    }
    setIsDownloadOpen(true);
  };

  const handlePrint = async () => {
    if (isRevoked) {
      setError("This certificate has been revoked and cannot be printed.");
      return;
    }
    if (isPrinting) return;

    setIsPrinting(true);
    setError("");

    try {
      await printCertificate({ fullName, courseName, certificate });
    } catch (printError) {
      setError(
        printError instanceof Error && printError.message
          ? printError.message
          : "Unable to print the certificate. Please try again."
      );
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <>
      <div className={`flex w-full max-w-[520px] flex-col gap-3 ${className}`}>
        {isRevoked ? (
          <p
            role="alert"
            className="rounded-2xl border border-[#E63946]/45 bg-[#E63946]/15 px-4 py-3 text-center text-xs font-medium leading-relaxed text-[#FFB4B9] sm:text-sm"
          >
            This certificate has been revoked and is not valid for
            verification. Download and print are disabled.
          </p>
        ) : null}

        <button
          type="button"
          onClick={handleOpenDownload}
          disabled={isRevoked}
          aria-disabled={isRevoked}
          className="flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#0d1420] shadow-[0_4px_24px_rgba(255,255,255,0.22)] transition-all duration-300 hover:scale-[1.015] hover:shadow-[0_0_0_1px_rgba(255,255,255,0.5),0_12px_36px_rgba(255,255,255,0.3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none disabled:hover:scale-100"
        >
          <FiDownload className="h-4 w-4" aria-hidden="true" />
          Download Certificate
        </button>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Link
            to="/certificate"
            className="flex h-[46px] items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 text-[13px] font-medium text-white transition-all duration-200 hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] sm:text-sm"
          >
            <FiRefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
            Check Another Certificate
          </Link>

          <button
            type="button"
            onClick={handlePrint}
            disabled={isPrinting || isRevoked}
            aria-disabled={isRevoked}
            aria-busy={isPrinting}
            className="flex h-[46px] cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 text-[13px] font-medium text-white transition-all duration-200 hover:border-[#F4A261]/50 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4A261] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
          >
            {isPrinting ? (
              <LoadingSpinner className="h-4 w-4 text-white" />
            ) : (
              <FiPrinter className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            {isPrinting ? "Preparing..." : "Print Certificate"}
          </button>
        </div>

        {error ? (
          <p
            role="alert"
            className="text-center text-xs font-medium text-[#E63946]"
          >
            {error}
          </p>
        ) : null}
      </div>

      {!isRevoked ? (
        <DownloadCertificateModal
          open={isDownloadOpen}
          fullName={fullName}
          courseName={courseName}
          certificate={certificate}
          onClose={() => setIsDownloadOpen(false)}
        />
      ) : null}
    </>
  );
}

export default CertificatePreview;
