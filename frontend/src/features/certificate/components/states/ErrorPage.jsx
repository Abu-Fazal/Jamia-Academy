import { useEffect, useMemo } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { FiAlertTriangle, FiArrowLeft, FiHome, FiRefreshCw } from "react-icons/fi";
import SEO from "../../../../shared/seo/SEO";
import SpaceBackground from "../../../../shared/components/background/SpaceBackground";
import { GlassContainer } from "../GlassContainer";
import { STATUS_MESSAGES } from "../../data/certificate.data";
import { useCertificateReducedMotion } from "../../hooks/useCertificateReducedMotion";
import {
  certCardVariants,
  getCertResultBadgeVariants,
  getCertResultContainerVariants,
  getCertResultItemVariants,
} from "../../motion/certificate.motion";

function readErrorData(locationState) {
  if (locationState?.errorMessage) {
    return locationState;
  }
  try {
    const raw = sessionStorage.getItem("jamia_cert_error");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.errorMessage ? parsed : null;
  } catch {
    return null;
  }
}

export function ErrorPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useCertificateReducedMotion();

  const errorData = useMemo(() => readErrorData(location.state), [location.state]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const errorMessage = errorData?.errorMessage || STATUS_MESSAGES.errorBody;
  const containerVariants = getCertResultContainerVariants(prefersReducedMotion);
  const itemVariants = getCertResultItemVariants(prefersReducedMotion);
  const badgeVariants = getCertResultBadgeVariants(prefersReducedMotion);

  const handleGoBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/certificate");
    }
  };

  return (
    <>
      <SEO
        title="Verification Error · Jamia Academy"
        description="Unable to verify the certificate right now. Please return to the verification page and try again."
        path="/certificate/error"
        robots="noindex, follow"
        imageAlt="Jamia Academy certificate verification error"
      />
      <div className="relative min-h-screen w-full overflow-hidden">
        <SpaceBackground />
        <main className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-4 py-24 sm:px-6">
          <motion.div
            variants={certCardVariants}
            initial="hidden"
            animate="visible"
            className="w-full max-w-[500px]"
          >
            <GlassContainer className="p-7 sm:p-10">
              <motion.section
                role="alert"
                aria-live="assertive"
                aria-labelledby="certificate-error-heading"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="flex flex-col items-center text-center"
              >
                <motion.div
                  variants={badgeVariants}
                  className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-[#F4A261]/40 bg-[#F4A261]/15 text-[#F4A261] shadow-[0_0_30px_rgba(244,162,97,0.28)]"
                >
                  <FiAlertTriangle className="h-8 w-8" aria-hidden="true" />
                </motion.div>

                <motion.span
                  variants={itemVariants}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#F4A261]/35 bg-[#F4A261]/10 px-3.5 py-1 text-xs font-medium tracking-wide text-[#F4A261] uppercase"
                >
                  Service Interruption
                </motion.span>

                <motion.h1
                  id="certificate-error-heading"
                  variants={itemVariants}
                  className="mt-4 font-[Poppins] text-3xl font-extrabold tracking-wide text-white sm:text-4xl"
                >
                  Verification Error
                </motion.h1>

                <motion.p
                  variants={itemVariants}
                  className="mt-3 max-w-md text-sm leading-relaxed text-white/75 sm:text-base"
                >
                  {errorMessage}
                </motion.p>

                <motion.div
                  variants={itemVariants}
                  className="mt-6 w-full rounded-2xl border border-[#F4A261]/25 bg-white/[0.04] p-4 text-left"
                >
                  <p className="text-xs leading-relaxed text-white/65">
                    Please check your internet connection or try verifying again in a moment. If the issue persists, contact Jamia Academy support.
                  </p>
                </motion.div>

                <motion.div
                  variants={itemVariants}
                  className="mt-7 flex w-full flex-col gap-3"
                >
                  <Link
                    to="/certificate"
                    className="flex h-[50px] w-full items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-[#0d1420] shadow-[0_4px_24px_rgba(255,255,255,0.22)] transition-transform duration-200 hover:scale-[1.015] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F4A261]"
                  >
                    <FiRefreshCw className="h-4 w-4" aria-hidden="true" />
                    Back to Certificate
                  </Link>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={handleGoBack}
                      className="flex h-[46px] cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 text-sm font-medium text-white transition-colors hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F4A261]"
                    >
                      <FiArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Go Back
                    </button>

                    <Link
                      to="/"
                      className="flex h-[46px] items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 text-sm font-medium text-white transition-colors hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#F4A261]"
                    >
                      <FiHome className="h-4 w-4" aria-hidden="true" />
                      Home
                    </Link>
                  </div>
                </motion.div>
              </motion.section>
            </GlassContainer>
          </motion.div>
        </main>
      </div>
    </>
  );
}

export default ErrorPage;