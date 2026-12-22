import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { FiAlertTriangle, FiRefreshCw, FiSearch } from "react-icons/fi";
import {
  CertificatePreview,
  CertificateActions,
} from "../CertificatePreview";
import { GlassContainer } from "../GlassContainer";
import { LoadingPage } from "./LoadingPage";

const STORAGE_KEY = "jamia_cert_success";
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/+$/,
  ""
);

const LOOKUP_STATUS = Object.freeze({
  IDLE: "idle",
  LOADING: "loading",
  SUCCESS: "success",
  NOT_FOUND: "not-found",
  ERROR: "error",
});

function readStoredResult() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function lookupCertificateByNumber(certificateNo, signal) {
  const response = await fetch(
    `${API_BASE_URL}/api/v1/certificates/number/${encodeURIComponent(certificateNo)}`,
    {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal,
    }
  );

  const payload = await response.json().catch(() => ({}));
  return {
    ok: response.ok,
    status: response.status,
    success: payload?.success === true,
    certificate: payload?.data?.certificate || null,
    message: typeof payload?.message === "string" ? payload.message : "",
  };
}

function LookupStatusCard({ tone, message, onRetry }) {
  const isError = tone === "error";
  return (
    <GlassContainer className="w-full max-w-[520px] p-7 text-center sm:p-10">
      <span
        className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full border ${
          isError
            ? "border-[#E63946]/45 bg-[#E63946]/15 text-[#E63946]"
            : "border-[#F4A261]/45 bg-[#F4A261]/15 text-[#F4A261]"
        }`}
      >
        {isError ? (
          <FiAlertTriangle className="h-7 w-7" aria-hidden="true" />
        ) : (
          <FiSearch className="h-7 w-7" aria-hidden="true" />
        )}
      </span>
      <p
        className={`mt-4 text-xs font-semibold uppercase tracking-[0.16em] ${
          isError ? "text-[#E63946]" : "text-[#F4A261]"
        }`}
      >
        {isError ? "Verification Issue" : "Certificate Not Found"}
      </p>
      <h1 className="mt-2 font-[Poppins] text-2xl font-extrabold tracking-wide text-white">
        {isError ? "Unable To Verify" : "No Issued Certificate Found"}
      </h1>
      <p
        role={isError ? "alert" : "status"}
        className="mt-3 text-sm leading-relaxed text-white/70"
      >
        {message ||
          (isError
            ? "We couldn't load this certificate right now. Please try again."
            : "This certificate number is invalid or no longer available.")}
      </p>
      <div className="mt-6 flex flex-col gap-3">
        {isError && onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="flex h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-[#0d1420] transition hover:scale-[1.01] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F]"
          >
            <FiRefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry Verification
          </button>
        ) : null}
        <Link
          to="/certificate"
          className="flex h-[46px] w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 text-sm font-medium text-white transition hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F]"
        >
          <FiRefreshCw className="h-4 w-4" aria-hidden="true" />
          Check Another Certificate
        </Link>
      </div>
    </GlassContainer>
  );
}

export function SuccessPage({
  courseName: courseNameProp,
  fullName: fullNameProp,
}) {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const certificateNo = (searchParams.get("certificateNo") || "").trim();
  const [reloadKey, setReloadKey] = useState(0);
  const [remoteState, setRemoteState] = useState({
    status: certificateNo ? LOOKUP_STATUS.LOADING : LOOKUP_STATUS.IDLE,
    certificate: null,
    message: "",
  });

  const fallbackData = useMemo(() => {
    if (fullNameProp) {
      return {
        fullName: fullNameProp,
        courseName: courseNameProp || "",
      };
    }
    if (location.state?.fullName) {
      return location.state;
    }
    return readStoredResult();
  }, [courseNameProp, fullNameProp, location.state]);

  useEffect(() => {
    if (!certificateNo) {
      setRemoteState({
        status: LOOKUP_STATUS.IDLE,
        certificate: null,
        message: "",
      });
      return undefined;
    }

    const controller = new AbortController();
    let isActive = true;

    setRemoteState({
      status: LOOKUP_STATUS.LOADING,
      certificate: null,
      message: "",
    });

    lookupCertificateByNumber(certificateNo, controller.signal)
      .then((result) => {
        if (!isActive) {
          return;
        }

        if (result.ok && result.success && result.certificate) {
          setRemoteState({
            status: LOOKUP_STATUS.SUCCESS,
            certificate: result.certificate,
            message: result.message,
          });
          return;
        }

        if (result.status === 400 || result.status === 404) {
          setRemoteState({
            status: LOOKUP_STATUS.NOT_FOUND,
            certificate: null,
            message:
              result.message ||
              "Certificate not found for this certificate number.",
          });
          return;
        }

        setRemoteState({
          status: LOOKUP_STATUS.ERROR,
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
        setRemoteState({
          status: LOOKUP_STATUS.ERROR,
          certificate: null,
          message:
            "Unable to verify certificate right now. Please check your connection and try again.",
        });
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, [certificateNo, reloadKey]);

  const handleRetry = useCallback(() => {
    setReloadKey((value) => value + 1);
  }, []);

  if (certificateNo) {
    if (remoteState.status === LOOKUP_STATUS.LOADING) {
      return <LoadingPage />;
    }

    if (
      remoteState.status === LOOKUP_STATUS.NOT_FOUND ||
      remoteState.status === LOOKUP_STATUS.ERROR
    ) {
      return (
        <LookupStatusCard
          tone={
            remoteState.status === LOOKUP_STATUS.ERROR ? "error" : "not-found"
          }
          message={remoteState.message}
          onRetry={
            remoteState.status === LOOKUP_STATUS.ERROR
              ? handleRetry
              : undefined
          }
        />
      );
    }

    if (remoteState.status === LOOKUP_STATUS.SUCCESS) {
      const certificate = remoteState.certificate;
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
            certificate={certificate}
          />
          <CertificateActions
            fullName={fullName}
            courseName={courseName}
            certificate={certificate}
          />
        </section>
      );
    }
  }

  if (!fallbackData?.fullName) {
    return <Navigate to="/certificate" replace />;
  }

  const { fullName, courseName, certificate } = fallbackData;

  return (
    <section
      aria-label="Verified certificate"
      className="flex w-full max-w-[1040px] flex-col items-center gap-6"
    >
      <CertificatePreview
        fullName={fullName}
        courseName={courseName}
        certificate={certificate}
      />
      <CertificateActions
        fullName={fullName}
        courseName={courseName}
        certificate={certificate}
      />
    </section>
  );
}

export default SuccessPage;
