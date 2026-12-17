import { useCallback, useMemo } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import {
  FiArrowLeft,
  FiHome,
  FiRefreshCw,
  FiSearch,
} from "react-icons/fi";
import { GlassContainer } from "../GlassContainer";
import { useCertificateReducedMotion } from "../../hooks/useCertificateReducedMotion";
import {
  certCardVariants,
  getCertResultBadgeVariants,
  getCertResultContainerVariants,
  getCertResultItemVariants,
} from "../../motion/certificate.motion";

const STORAGE_KEY = "jamia_cert_not_found";

function readStoredNotFound() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function NotFoundPage({
  fullName: fullNameProp,
  courseName: courseNameProp,
  onRestart,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useCertificateReducedMotion();

  const resolvedData = useMemo(() => {
    if (fullNameProp || courseNameProp) {
      return {
        fullName: fullNameProp || "",
        courseName: courseNameProp || "",
      };
    }
    if (location.state?.fullName || location.state?.courseName) {
      return location.state;
    }
    return readStoredNotFound();
  }, [courseNameProp, fullNameProp, location.state]);

  const handleGoBack = useCallback(() => {
    if (onRestart) {
      onRestart();
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/certificate");
    }
  }, [navigate, onRestart]);

  if (!resolvedData) {
    return <Navigate to="/certificate" replace />;
  }

  const { fullName, courseName, message } = resolvedData;
  const containerVariants = getCertResultContainerVariants(prefersReducedMotion);
  const itemVariants = getCertResultItemVariants(prefersReducedMotion);
  const badgeVariants = getCertResultBadgeVariants(prefersReducedMotion);

  return (
    <motion.section
      aria-labelledby="certificate-not-found-heading"
      role="status"
      aria-live="polite"
      variants={certCardVariants}
      initial="hidden"
      animate="visible"
      className="w-full max-w-[520px]"
    >
      <GlassContainer className="p-7 text-center sm:p-10">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col items-center"
        >
          <motion.div
            variants={badgeVariants}
            className="mb-5 flex h-20 w-20 items-center justify-center rounded-full border border-[#F4A261]/45 bg-[#F4A261]/15 text-[#F4A261] shadow-[0_0_32px_rgba(244,162,97,0.28)]"
          >
            <FiSearch className="h-8 w-8" aria-hidden="true" />
          </motion.div>

          <motion.p
            variants={itemVariants}
            className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#F4A261]"
          >
            	Details Not Matched
          </motion.p>

          <motion.h1
            id="certificate-not-found-heading"
            variants={itemVariants}
            className="font-[Poppins] text-2xl font-extrabold tracking-wide text-white sm:text-3xl"
          >
            Certificate Not Found
          </motion.h1>

          <motion.p
            variants={itemVariants}
            className="mt-3 max-w-md text-sm leading-relaxed text-white/70 sm:text-base"
          >
            {message ||
              "Record Not Found! Please verify your details and try again, or contact Jamia Academy for further assistance."}
          </motion.p>

          {(fullName || courseName) && (
            <motion.div
              variants={itemVariants}
              className="mt-6 w-full rounded-2xl border border-[#E63946]/30 bg-white/[0.04] p-5 text-left"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50">
                Submitted Details
              </p>
              {fullName && (
                <p className="mt-2 text-sm text-white/85">
                  <span className="text-white/50">Student Name: </span>
                  <span className="font-semibold text-white">{fullName}</span>
                </p>
              )}
              {courseName && (
                <p className="mt-1.5 text-sm text-white/85">
                  <span className="text-white/50">Course Name: </span>
                  <span className="font-semibold text-[#F4A261]">
                    {courseName}
                  </span>
                </p>
              )}
            </motion.div>
          )}

          <motion.p
            variants={itemVariants}
            className="mt-4 text-xs leading-relaxed text-white/60 sm:text-sm"
          >
            Please double-check the spelling of your name, father&apos;s name, and
            course title as printed on your certificate.
          </motion.p>

          <motion.div
            variants={itemVariants}
            className="mt-7 flex w-full flex-col gap-3"
          >
            <Link
              to="/certificate"
              className="flex h-[50px] w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#0d1420] shadow-[0_4px_24px_rgba(255,255,255,0.22)] transition-all duration-300 hover:scale-[1.015] hover:shadow-[0_0_0_1px_rgba(255,255,255,0.5),0_12px_36px_rgba(255,255,255,0.3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F]"
            >
              <FiRefreshCw className="h-4 w-4" aria-hidden="true" />
              Try Certificate Again
            </Link>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={handleGoBack}
                className="flex h-[46px] cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 text-sm font-medium text-white transition-all duration-200 hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F]"
              >
                <FiArrowLeft className="h-4 w-4" aria-hidden="true" />
                Go Back
              </button>

              <Link
                to="/"
                className="flex h-[46px] items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-5 text-sm font-medium text-white transition-all duration-200 hover:border-[#F4A261]/50 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4A261]"
              >
                <FiHome className="h-4 w-4" aria-hidden="true" />
                Home
              </Link>
            </div>
          </motion.div>
        </motion.div>
      </GlassContainer>
    </motion.section>
  );
}

export default NotFoundPage;