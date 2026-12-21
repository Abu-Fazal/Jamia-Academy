import { useEffect, useId, useState } from "react";
import { FiPrinter } from "react-icons/fi";
import { LoadingSpinner } from "./LoadingSpinner";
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

export function CertificatePrintButton({
  fullName,
  courseName,
  certificate,
  className = "",
}) {
  const [isPrinting, setIsPrinting] = useState(false);
  const [error, setError] = useState("");

  const handlePrint = async () => {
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
    <div className={`flex w-full flex-col items-center gap-2 ${className}`}>
      <button
        type="button"
        onClick={handlePrint}
        disabled={isPrinting}
        aria-busy={isPrinting}
        className="flex h-[50px] w-full max-w-[420px] cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#0d1420] shadow-[0_4px_24px_rgba(255,255,255,0.22)] transition-all duration-300 hover:scale-[1.015] hover:shadow-[0_0_0_1px_rgba(255,255,255,0.5),0_12px_36px_rgba(255,255,255,0.3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:scale-100"
      >
        {isPrinting ? (
          <LoadingSpinner className="h-4 w-4 text-[#0d1420]" />
        ) : (
          <FiPrinter className="h-4 w-4" aria-hidden="true" />
        )}
        {isPrinting ? "Preparing Certificate..." : "Print Certificate"}
      </button>
      {error ? (
        <p
          role="alert"
          className="text-center text-xs font-medium text-[#E63946]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

export default CertificatePreview;
