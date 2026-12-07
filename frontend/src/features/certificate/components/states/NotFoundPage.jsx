import { useEffect, useMemo } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { FiAlertCircle, FiArrowLeft, FiHome, FiSearch } from "react-icons/fi";
import SEO from "../../../../shared/seo/SEO";
import SpaceBackground from "../../../../shared/components/background/SpaceBackground";
import { GlassContainer } from "../GlassContainer";
import { useCertificateReducedMotion } from "../../hooks/useCertificateReducedMotion";
import {
  certCardVariants,
  getCertResultBadgeVariants,
  getCertResultContainerVariants,
  getCertResultItemVariants,
} from "../../motion/certificate.motion";

function readNotFoundData(locationState) {
  if (locationState?.fullName || locationState?.courseName) {
    return locationState;
  }
  try {
    const raw = sessionStorage.getItem("jamia_cert_not_found");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.fullName || parsed?.courseName ? parsed : null;
  } catch {
    return null;
  }
}

export function NotFoundPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useCertificateReducedMotion();

  const notFoundData = useMemo(() => readNotFoundData(location.state), [location.state]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (!notFoundData) {
    return <Navigate to="/certificate" replace />;
  }

  const { fullName, courseName, message } = notFoundData;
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
        title="Certificate Not Found · Jamia Academy"
        description="No matching certificate record was found in Jamia Academy records."
        path="/certificate/not-found"
        robots="noindex, follow"
        imageAlt="Jamia Academy certificate not found"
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
                role="status"
                aria-live="polite"
                aria-labelledby="certificate-not-found-heading"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="flex flex-col items-center text-center"
              >
                <motion.div
                  variants={badgeVariants}
                  className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-[#E63946]/40 bg-[#E63946]/15 text-[#E63946] shadow-[0_0_30px_rgba(230,57,70,0.28)]"
                >
                  <FiAlertCircle className="h-8 w-8" aria-hidden="true" />
                </motion.div>

                <motion.span
                  variants={itemVariants}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E63946]/35 bg-[#E63946]/10 px-3.5 py-1 text-xs font-medium tracking-wide text-[#E63946] uppercase"
                >
                  No Record Matched
                </motion.span>

                <motion.h1
                  id="certificate-not-found-heading"
                  variants={itemVariants}
                  className="mt-4 font-[Poppins] text-3xl font-extrabold tracking-wide text-white sm:text-4xl"
                >
                  Certificate Not Found
                </motion.h1>

                <motion.p
                  variants={itemVariants}
                  className="mt-3 max-w-md text-sm leading-relaxed text-white/75 sm:text-base"
                >
                  {message ||
                    "No matching student record exists for the provided details and course at Jamia Academy."}
                </motion.p>

                <motion.div
                  variants={itemVariants}
                  className="mt-6 w-full rounded-2xl border border-[#E63946]/25 bg-white/[0.04] p-5 text-left"
                >
                  <p className="text-xs uppercase tracking-wider text-white/50">
                    Submitted Details
                  </p>
                  {fullName && (
                    <p className="mt-2 text-sm text-white/80">
                      <span className="text-white/50">Student: </span>
                      <span className="font-medium text-white">{fullName}</span>
                    </p>
                  )}
                  {courseName && (
                    <p className="mt-1 text-sm text-white/80">
                      <span className="text-white/50">Course: </span>
                      <span className="font-medium text-[#F4A261]">{courseName}</span>
                    </p>
                  )}
                  <p className="mt-3 border-t border-white/10 pt-3 text-xs leading-relaxed text-white/60">
                    Please verify the exact spelling of your name, father&apos;s name, and selected course on your original Jamia Academy certificate.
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
                    <FiSearch className="h-4 w-4" aria-hidden="true" />
                    Try Certificate Again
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

export default NotFoundPage;