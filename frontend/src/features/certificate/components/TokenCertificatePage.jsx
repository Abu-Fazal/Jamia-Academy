import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion as Motion } from "motion/react";
import {
  FiAlertTriangle,
  FiHome,
  FiRefreshCw,
  FiSearch,
} from "react-icons/fi";
import { GlassContainer } from "./GlassContainer";
import {
  CertificatePreview,
  CertificatePrintButton,
} from "./CertificatePreview";
import { LoadingPage } from "./states/LoadingPage";
import { useCertificateReducedMotion } from "../hooks/useCertificateReducedMotion";
import {
  certCardVariants,
  getCertResultBadgeVariants,
  getCertResultContainerVariants,
  getCertResultItemVariants,
} from "../motion/certificate.motion";
import { buildCertificateVerifyUrl } from "../utils/certificateDisplay";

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
  const [state, setState] = useState({
    status: TOKEN_STATUS.LOADING,
    certificate: null,
    message: "",
  });
  const [reloadKey, setReloadKey] = useState(0);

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

  const certificateForPreview = useMemo(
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
  const fullName = certificate.fullName || "Student";
  const courseName = certificate.courseName || "Certified Course";

  return (
    <section
      aria-label="Verified certificate"
      className="flex w-full max-w-[1040px] flex-col items-center gap-6"
    >
      <CertificatePreview
        fullName={fullName}
        courseName={courseName}
        certificate={certificateForPreview}
      />
      <CertificatePrintButton
        fullName={fullName}
        courseName={courseName}
        certificate={certificateForPreview}
      />
    </section>
  );
}

export default TokenCertificatePage;
