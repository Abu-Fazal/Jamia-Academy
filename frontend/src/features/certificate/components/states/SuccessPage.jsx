import { useEffect, useMemo } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { FiArrowLeft, FiAward, FiCheckCircle, FiHome, FiShield } from "react-icons/fi";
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

function readSuccessData(locationState) {
  if (locationState?.fullName && locationState?.courseName) {
    return locationState;
  }
  try {
    const raw = sessionStorage.getItem("jamia_cert_success");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.fullName && parsed?.courseName ? parsed : null;
  } catch {
    return null;
  }
}

export function SuccessPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useCertificateReducedMotion();

  const verifiedData = useMemo(() => readSuccessData(location.state), [location.state]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (!verifiedData) {
    return <Navigate to="/certificate" replace />;
  }

  const { fullName, courseName, message } = verifiedData;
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
        title={`Certificate Verified: ${fullName} · Jamia Academy`}
        description={`${fullName} has successfully completed ${courseName} at Jamia Academy.`}
        path="/certificate/success"
        robots="noindex, follow"
        imageAlt="Jamia Academy verified certificate"
      />
      <div className="relative min-h-screen w-full overflow-hidden">
        <SpaceBackground />
        <main className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-4 py-24 sm:px-6">
          <motion.div
            variants={certCardVariants}
            initial="hidden"
            animate="visible"
            className="w-full max-w-[520px]"
          >
            <GlassContainer className="p-7 sm:p-10">
              <motion.section
                role="status"
                aria-live="polite"
                aria-labelledby="certificate-success-heading"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
                className="flex flex-col items-center text-center"
              >
                <motion.div
                  variants={badgeVariants}
                  className="mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-[#2A9D8F]/40 bg-[#2A9D8F]/15 text-[#2A9D8F] shadow-[0_0_30px_rgba(42,157,143,0.3)]"
                >
                  <FiCheckCircle className="h-8 w-8" aria-hidden="true" />
                </motion.div>

                <motion.span
                  variants={itemVariants}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#2A9D8F]/35 bg-[#2A9D8F]/10 px-3.5 py-1 text-xs font-medium tracking-wide text-[#2A9D8F] uppercase"
                >
                  <FiShield className="h-3.5 w-3.5" aria-hidden="true" />
                  Official Record Verified
                </motion.span>

                <motion.h1
                  id="certificate-success-heading"
                  variants={itemVariants}
                  className="mt-4 font-[Poppins] text-3xl font-extrabold tracking-wide text-white sm:text-4xl"
                >
                  Congratulations,{" "}
                  <span className="text-[#F4A261]">{fullName}</span>!
                </motion.h1>

                <motion.p
                  variants={itemVariants}
                  className="mt-3 max-w-md text-sm leading-relaxed text-white/75 sm:text-base"
                >
                  {message ||
                    `Congratulations, ${fullName}! You have successfully completed the ${courseName} course at Jamia Academy.`}
                </motion.p>

                <motion.div
                  variants={itemVariants}
                  className="mt-6 w-full rounded-2xl border border-white/15 bg-white/[0.05] p-5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2A9D8F]/20 text-[#2A9D8F]">
                      <FiAward className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div>
                        <p className="text-xs uppercase tracking-wider text-white/50">
                          Student Name
                        </p>
                        <p className="text-base font-semibold text-white">
                          {fullName}
                        </p>
                      </div>
                      <div className="border-t border-white/10 pt-2">
                        <p className="text-xs uppercase tracking-wider text-white/50">
                          Completed Course
                        </p>
                        <p className="text-base font-semibold text-[#2A9D8F]">
                          {courseName}
                        </p>
                      </div>
                      <div className="border-t border-white/10 pt-2">
                        <p className="text-xs uppercase tracking-wider text-white/50">
                          Issued By
                        </p>
                        <p className="text-sm font-medium text-[#F7F3E9]">
                          Jamia Academy, New Delhi
                        </p>
                      </div>
                    </div>
                  </div>
                </motion.div>

                <motion.div
                  variants={itemVariants}
                  className="mt-7 flex w-full flex-col gap-3"
                >
                  <Link
                    to="/certificate"
                    className="flex h-[50px] w-full items-center justify-center gap-2 rounded-full bg-white text-[15px] font-semibold text-[#0d1420] shadow-[0_4px_24px_rgba(255,255,255,0.22)] transition-transform duration-200 hover:scale-[1.015] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F]"
                  >
                    <FiAward className="h-4 w-4" aria-hidden="true" />
                    Verify Another Certificate
                  </Link>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={handleGoBack}
                      className="flex h-[46px] cursor-pointer items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 text-sm font-medium text-white transition-colors hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2A9D8F]"
                    >
                      <FiArrowLeft className="h-4 w-4" aria-hidden="true" />
                      Go Back
                    </button>

                    <Link
                      to="/"
                      className="flex h-[46px] items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 text-sm font-medium text-white transition-colors hover:border-white/30 hover:bg-white/[0.12] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2A9D8F]"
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

export default SuccessPage;