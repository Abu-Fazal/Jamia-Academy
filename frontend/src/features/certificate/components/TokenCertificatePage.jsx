import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion as Motion } from "motion/react";
import {
  FiAlertTriangle,
  FiAward,
  FiCheckCircle,
  FiDownload,
  FiExternalLink,
  FiHome,
  FiRefreshCw,
  FiSearch,
  FiXCircle,
} from "react-icons/fi";
import { GlassContainer } from "./GlassContainer";
import { LoadingSpinner } from "./LoadingSpinner";
import { LoadingPage } from "./states/LoadingPage";
import { DownloadCertificateModal } from "./DownloadCertificateModal";
import { useCertificateReducedMotion } from "../hooks/useCertificateReducedMotion";
import {
  certCardVariants,
  getCertResultBadgeVariants,
  getCertResultContainerVariants,
  getCertResultItemVariants,
} from "../motion/certificate.motion";
import {
  buildCertificateVerifyUrl,
  createVerificationQrDataUrl,
  formatCertificateDate,
  formatCourseDuration,
} from "../utils/certificateDisplay";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/+$/,
  ""
);

const TOKEN_STATUS = Object.freeze({
  LOADING: "loading",
  SUCCESS: "success",
  NOT_FOUND: "not-found",
  ERROR: "error",
});

async function lookupCertificate(token, signal) {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/certificates/token/${encodeURIComponent(token)}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal,
    }
  );

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    payload = {};
  }

  return {
    ok: response.ok,
    status: response.status,
    success: payload?.success === true,
    certificate: payload?.data?.certificate || null,
    message: payload?.message || "",
  };
}

function TokenStatusCard({ tone, message, onRetry }) {
  const prefersReducedMotion = useCertificateReducedMotion();
  const containerVariants = getCertResultContainerVariants(prefersReducedMotion);
  const itemVariants = getCertResultItemVariants(prefersReducedMotion);
  const badgeVariants = getCertResultBadgeVariants(prefersReducedMotion);

  const isError = tone === "error";
  const Icon = isError ? FiAlertTriangle : FiSearch;
  const accentClass = isError
    ? "border-[#E63946]/45 bg-[#E63946]/15 text-[#E63946] shadow-[0_0_32px_rgba(230,57,70,0.3)]"
    : "border-[#F4A261]/45 bg-[#F4A261]/15 text-[#F4A261] shadow-[0_0_32px_rgba(244,162,97,0.28)]";
  const eyebrowClass = isError ? "text-[#E63946]" : "text-[#F4A261]";

  return (
    <Motion.section
      aria-labelledby="certificate-token-status-heading"
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      variants={certCardVariants}
      initial="hidden"
      animate="visible"
      className="w-full max-w-[520px]"
    >
      <GlassContainer className="p-7 text-center sm:p-10">
        <Motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col items-center"
        >
          <Motion.div
            variants={badgeVariants}
            className={`mb-5 flex h-20 w-20 items-center justify-center rounded-full border ${accentClass}`}
          >
            <Icon className="h-8 w-8" aria-hidden="true" />
          </Motion.div>

          <Motion.p
            variants={itemVariants}
            className={`mb-2 text-xs font-semibold uppercase tracking-[0.16em] ${eyebrowClass}`}
          >
            {isError ? "Verification Issue" : "Verification Unsuccessful"}
          </Motion.p>

          <Motion.h1
            id="certificate-token-status-heading"
            variants={itemVariants}
            className="font-[Poppins] text-2xl font-extrabold tracking-wide text-white sm:text-3xl"
          >
            {isError ? "Unable To Verify" : "Certificate Not Found"}
          </Motion.h1>

          <Motion.p
            variants={itemVariants}
            className="mt-3 max-w-md text-sm leading-relaxed text-white/70 sm:text-base"
          >
            {message ||
              (isError
                ? "We couldn't verify this certificate right now. Please try again in a moment."
                : "This certificate verification link is invalid or no longer exists.")}
          </Motion.p>

          <Motion.div
            variants={itemVariants}
            className="mt-7 flex w-full flex-col gap-3"
          >
            {isError && onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#0d1420] shadow-[0_4px_24px_rgba(255,255,255,0.22)] transition-all duration-300 hover:scale-[1.015] hover:shadow-[0_0_0_1px_rgba(255,255,255,0.5),0_12px_36px_rgba(255,255,255,0.3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F]"
              >
                <FiRefreshCw className="h-4 w-4" aria-hidden="true" />
                Retry Verification
              </button>
            ) : (
              <Link
                to="/certificate"
                className="flex h-[50px] w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#0d1420] shadow-[0_4px_24px_rgba(255,255,255,0.22)] transition-all duration-300 hover:scale-[1.015] hover:shadow-[0_0_0_1px_rgba(255,255,255,0.5),0_12px_36px_rgba(255,255,255,0.3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F]"
              >
                <FiRefreshCw className="h-4 w-4" aria-hidden="true" />
                Verify Another Certificate
              </Link>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {isError && (
                <Link
                  to="/certificate"
                  className="flex h-[46px] items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 text-sm font-medium text-white transition-all duration-200 hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F]"
                >
                  <FiRefreshCw className="h-4 w-4" aria-hidden="true" />
                  Back to Certificate
                </Link>
              )}

              <Link
                to="/"
                className="flex h-[46px] items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 text-sm font-medium text-white transition-all duration-200 hover:border-[#F4A261]/50 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4A261]"
              >
                <FiHome className="h-4 w-4" aria-hidden="true" />
                Home
              </Link>
            </div>
          </Motion.div>
        </Motion.div>
      </GlassContainer>
    </Motion.section>
  );
}

export function TokenCertificatePage({ token }) {
  const prefersReducedMotion = useCertificateReducedMotion();
  const [state, setState] = useState({
    status: TOKEN_STATUS.LOADING,
    certificate: null,
    message: "",
  });
  const [reloadKey, setReloadKey] = useState(0);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState("");
  const [isDownloadOpen, setIsDownloadOpen] = useState(false);

  const verificationBaseUrl = state.certificate?.verificationBaseUrl;
  const verifyUrl = useMemo(
    () => buildCertificateVerifyUrl(token, verificationBaseUrl),
    [token, verificationBaseUrl]
  );

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    setState({
      status: TOKEN_STATUS.LOADING,
      certificate: null,
      message: "",
    });
    setQrCodeDataUrl("");

    if (!token) {
      setState({
        status: TOKEN_STATUS.NOT_FOUND,
        certificate: null,
        message: "This certificate verification link is missing a token.",
      });
      return () => controller.abort();
    }

    lookupCertificate(token, controller.signal)
      .then((result) => {
        if (!isActive) {
          return;
        }

        if (result.ok && result.success && result.certificate) {
          setState({
            status: TOKEN_STATUS.SUCCESS,
            certificate: result.certificate,
            message: result.message,
          });
          return;
        }

        if (result.status === 400 || result.status === 404) {
          setState({
            status: TOKEN_STATUS.NOT_FOUND,
            certificate: null,
            message:
              result.message ||
              "Certificate not found for this verification link.",
          });
          return;
        }

        setState({
          status: TOKEN_STATUS.ERROR,
          certificate: null,
          message:
            result.message ||
            "Unable to verify certificate right now. Please try again later.",
        });
      })
      .catch((error) => {
        if (!isActive || error?.name === "AbortError") {
          return;
        }

        setState({
          status: TOKEN_STATUS.ERROR,
          certificate: null,
          message:
            "Unable to verify certificate right now. Please check your connection and try again.",
        });
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [reloadKey, token]);

  useEffect(() => {
    if (state.status !== TOKEN_STATUS.SUCCESS || !verifyUrl) {
      return undefined;
    }

    let isActive = true;
    createVerificationQrDataUrl(verifyUrl)
      .then((dataUrl) => {
        if (isActive) {
          setQrCodeDataUrl(dataUrl);
        }
      })
      .catch(() => {
        if (isActive) {
          setQrCodeDataUrl("");
        }
      });

    return () => {
      isActive = false;
    };
  }, [state.status, verifyUrl]);

  const certificateForDownload = useMemo(
    () =>
      state.certificate
        ? {
            ...state.certificate,
            verifyUrl,
          }
        : null,
    [state.certificate, verifyUrl]
  );

  const handleRetry = useCallback(() => {
    setReloadKey((value) => value + 1);
  }, []);

  const containerVariants = getCertResultContainerVariants(prefersReducedMotion);
  const itemVariants = getCertResultItemVariants(prefersReducedMotion);
  const badgeVariants = getCertResultBadgeVariants(prefersReducedMotion);

  if (state.status === TOKEN_STATUS.LOADING) {
    return <LoadingPage />;
  }

  if (state.status === TOKEN_STATUS.NOT_FOUND || state.status === TOKEN_STATUS.ERROR) {
    return (
      <TokenStatusCard
        tone={state.status === TOKEN_STATUS.ERROR ? "error" : "not-found"}
        message={state.message}
        onRetry={state.status === TOKEN_STATUS.ERROR ? handleRetry : undefined}
      />
    );
  }

  const certificate = state.certificate;
  const isRevoked = certificate.status === "revoked";
  const isIssued = certificate.status === "issued";
  const fullName = certificate.fullName || "Student";
  const courseName = certificate.courseName || "Certified Course";

  const detailItems = [
    { label: "Certificate No.", value: certificate.certificateNo },
    { label: "Registration No.", value: certificate.registrationNo },
    { label: "Student Name", value: certificate.fullName },
    { label: "Father's Name", value: certificate.fatherName },
    { label: "Course Name", value: certificate.courseName },
    {
      label: "Course Duration",
      value: formatCourseDuration(certificate.durationMonths),
    },
    { label: "Grade", value: certificate.grade },
    {
      label: "Issue Date",
      value: formatCertificateDate(certificate.issueDate),
    },
    {
      label: "Course Start Date",
      value: formatCertificateDate(certificate.courseStartDate),
    },
    {
      label: "Course End Date",
      value: formatCertificateDate(certificate.courseEndDate),
    },
  ];

  const skills = Array.isArray(certificate.skills)
    ? certificate.skills.filter(
        (skill) => typeof skill === "string" && skill.trim().length > 0
      )
    : [];

  return (
    <Motion.section
      aria-labelledby="certificate-token-heading"
      role="status"
      aria-live="polite"
      variants={certCardVariants}
      initial="hidden"
      animate="visible"
      className="w-full max-w-[760px]"
    >
      <GlassContainer className="p-6 text-center sm:p-9">
        <Motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col items-center"
        >
          <Motion.div
            variants={badgeVariants}
            className={`mb-5 flex h-20 w-20 items-center justify-center rounded-full border ${
              isRevoked
                ? "border-[#E63946]/45 bg-[#E63946]/15 text-[#E63946] shadow-[0_0_36px_rgba(230,57,70,0.3)]"
                : "border-[#2A9D8F]/45 bg-[#2A9D8F]/15 text-[#2A9D8F] shadow-[0_0_36px_rgba(42,157,143,0.35)]"
            }`}
          >
            {isRevoked ? (
              <FiXCircle className="h-9 w-9" aria-hidden="true" />
            ) : (
              <FiAward className="h-9 w-9" aria-hidden="true" />
            )}
          </Motion.div>

          <Motion.div
            variants={itemVariants}
            className={`mb-3 inline-flex items-center gap-2 rounded-full border px-4 py-1 text-xs font-semibold uppercase tracking-[0.14em] ${
              isRevoked
                ? "border-[#E63946]/35 bg-[#E63946]/10 text-[#FFB4B9]"
                : "border-[#2A9D8F]/35 bg-[#2A9D8F]/10 text-[#2A9D8F]"
            }`}
          >
            {isRevoked ? (
              <FiXCircle className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <FiCheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {isRevoked
                ? "Certificate Revoked"
                : isIssued
                  ? "Certificate Verified"
                  : String(certificate.status || "Certificate Record")}
            </span>
          </Motion.div>

          <Motion.h1
            id="certificate-token-heading"
            variants={itemVariants}
            className="font-[Poppins] text-3xl font-extrabold tracking-wide text-white sm:text-4xl"
          >
            <span
              className={`block bg-clip-text text-transparent ${
                isRevoked
                  ? "bg-gradient-to-r from-[#E63946] via-[#F4A261] to-[#E63946]"
                  : "bg-gradient-to-r from-[#F4A261] via-[#FFD166] to-[#2A9D8F]"
              }`}
            >
              {isRevoked ? "Certificate Revoked" : "Certificate Verified"}
            </span>
            <span className="mt-3 block w-full rounded-2xl border border-[#F4A261]/35 bg-gradient-to-r from-[#2A9D8F]/20 via-[#F4A261]/15 to-[#FFD166]/20 px-5 py-2.5 text-2xl text-[#FFFDF7] shadow-[0_0_30px_rgba(244,162,97,0.18)] sm:text-3xl">
              {fullName}
            </span>
          </Motion.h1>

          <Motion.p
            variants={itemVariants}
            className="mt-3 max-w-md text-sm leading-relaxed text-white/75 sm:text-base"
          >
            <span className="font-semibold text-white">{fullName}</span> has
            successfully completed{" "}
            <span className="font-semibold uppercase text-[#F4A261]">
              {courseName}
            </span>{" "}
            course from{" "}
            <span className="font-semibold text-[#FFFDF7]">Jamia Academy</span>.
          </Motion.p>

          {isRevoked && (
            <Motion.div
              variants={itemVariants}
              role="alert"
              className="mt-5 w-full rounded-2xl border border-[#E63946]/35 bg-[#E63946]/10 p-4 text-left"
            >
              <p className="text-sm leading-relaxed text-[#FFB4B9]">
                This certificate has been revoked
                {certificate.revokedAt
                  ? ` on ${formatCertificateDate(certificate.revokedAt)}`
                  : ""}{" "}
                and is no longer valid.
              </p>
            </Motion.div>
          )}

          <Motion.div
            variants={itemVariants}
            className="mt-6 w-full rounded-2xl border border-[#2A9D8F]/30 bg-white/[0.04] p-5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50">
              Certificate Details
            </p>

            <dl className="mt-3 grid grid-cols-1 gap-x-5 gap-y-3.5 sm:grid-cols-2">
              {detailItems.map((item) => (
                <div key={item.label}>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
                    {item.label}
                  </dt>
                  <dd className="mt-1 break-words font-[Poppins] text-sm font-semibold text-white sm:text-base">
                    {item.value || "Not available"}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 h-px w-full bg-white/10" aria-hidden="true" />

            <div className="mt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
                Skills
              </p>
              {skills.length > 0 ? (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {skills.map((skill) => (
                    <li
                      key={skill}
                      className="rounded-full border border-[#2A9D8F]/35 bg-[#2A9D8F]/10 px-3 py-1 text-xs font-medium text-[#9BE3D9]"
                    >
                      {skill}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-sm text-white/60">Not available</p>
              )}
            </div>

            <div className="mt-5 h-px w-full bg-white/10" aria-hidden="true" />

            <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-left">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
                  Verification QR
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-white/65 sm:text-sm">
                  Scan to open this certificate on the official Jamia Academy
                  verification page.
                </p>
                <a
                  href={verifyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex max-w-full items-center gap-1.5 break-all text-xs font-medium text-[#9BE3D9] underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F]"
                >
                  <FiExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="break-all">{verifyUrl}</span>
                </a>
              </div>

              <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-white p-1.5">
                {qrCodeDataUrl ? (
                  <img
                    src={qrCodeDataUrl}
                    alt="QR code linking to this certificate verification page"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <LoadingSpinner className="h-6 w-6 text-[#2A9D8F]" />
                )}
              </div>
            </div>
          </Motion.div>

          <Motion.div
            variants={itemVariants}
            className="mt-7 flex w-full flex-col gap-3"
          >
            <button
              type="button"
              onClick={() => setIsDownloadOpen(true)}
              disabled={!isIssued}
              className="flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#0d1420] shadow-[0_4px_24px_rgba(255,255,255,0.22)] transition-all duration-300 hover:scale-[1.015] hover:shadow-[0_0_0_1px_rgba(255,255,255,0.5),0_12px_36px_rgba(255,255,255,0.3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100 disabled:hover:shadow-none"
            >
              <FiDownload className="h-4 w-4" aria-hidden="true" />
              {isIssued
                ? "Download Certificate"
                : isRevoked
                  ? "Certificate Revoked"
                  : "Download Unavailable"}
            </button>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Link
                to="/certificate"
                className="flex h-[46px] items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 text-xs font-medium text-white transition-all duration-200 hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F] sm:text-[13px]"
              >
                <FiRefreshCw className="h-4 w-4 shrink-0" aria-hidden="true" />
                Verify Another Certificate
              </Link>

              <Link
                to="/"
                className="flex h-[46px] items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 text-sm font-medium text-white transition-all duration-200 hover:border-[#F4A261]/50 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4A261]"
              >
                <FiHome className="h-4 w-4" aria-hidden="true" />
                Home
              </Link>
            </div>
          </Motion.div>
        </Motion.div>
      </GlassContainer>

      <DownloadCertificateModal
        open={isDownloadOpen}
        fullName={fullName}
        courseName={courseName}
        certificate={certificateForDownload}
        onClose={() => setIsDownloadOpen(false)}
      />
    </Motion.section>
  );
}

export default TokenCertificatePage;
