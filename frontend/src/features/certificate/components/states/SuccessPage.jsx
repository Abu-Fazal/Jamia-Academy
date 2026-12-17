import { useMemo, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { motion } from "motion/react";
import {
  FiAward,
  FiCheckCircle,
  FiDownload,
  FiHome,
  FiRefreshCw,
  FiShield,
} from "react-icons/fi";
import { GlassContainer } from "../GlassContainer";
import { DownloadCertificateModal } from "../DownloadCertificateModal";
import { useCertificateReducedMotion } from "../../hooks/useCertificateReducedMotion";
import {
  certCardVariants,
  getCertResultBadgeVariants,
  getCertResultContainerVariants,
  getCertResultItemVariants,
} from "../../motion/certificate.motion";

const STORAGE_KEY = "jamia_cert_success";

function readStoredResult() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function SuccessPage({
  courseName: courseNameProp,
  fullName: fullNameProp,
}) {
  const location = useLocation();
  const prefersReducedMotion = useCertificateReducedMotion();
  const [isDownloadOpen, setIsDownloadOpen] = useState(false);

  const resolvedData = useMemo(() => {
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

  if (!resolvedData?.fullName) {
    return <Navigate to="/certificate" replace />;
  }

  const { fullName, courseName } = resolvedData;
  const containerVariants = getCertResultContainerVariants(prefersReducedMotion);
  const itemVariants = getCertResultItemVariants(prefersReducedMotion);
  const badgeVariants = getCertResultBadgeVariants(prefersReducedMotion);

  return (
    <motion.section
      aria-labelledby="certificate-success-heading"
      role="status"
      aria-live="polite"
      variants={certCardVariants}
      initial="hidden"
      animate="visible"
      className="w-full max-w-[540px]"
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
            className="mb-5 flex h-20 w-20 items-center justify-center rounded-full border border-[#2A9D8F]/45 bg-[#2A9D8F]/15 text-[#2A9D8F] shadow-[0_0_36px_rgba(42,157,143,0.35)]"
          >
            <FiAward className="h-9 w-9" aria-hidden="true" />
          </motion.div>

          <motion.div
            variants={itemVariants}
            className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#2A9D8F]/35 bg-[#2A9D8F]/10 px-4 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#2A9D8F]"
          >
            <FiCheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Certificate Verified</span>
          </motion.div>

          <motion.h1
            id="certificate-success-heading"
            variants={itemVariants}
            className="font-[Poppins] text-3xl font-extrabold tracking-wide text-white sm:text-4xl"
          >
            <span className="block bg-gradient-to-r from-[#F4A261] via-[#FFD166] to-[#2A9D8F] bg-clip-text text-transparent">
              Congratulations!
            </span>
            <span className="mt-3 block w-full rounded-2xl border border-[#F4A261]/35 bg-gradient-to-r from-[#2A9D8F]/20 via-[#F4A261]/15 to-[#FFD166]/20 px-5 py-2.5 text-2xl text-[#FFFDF7] shadow-[0_0_30px_rgba(244,162,97,0.18)] sm:text-3xl">
              {fullName}
            </span>
          </motion.h1>

          <motion.p
            variants={itemVariants}
            className="mt-3 max-w-md text-sm leading-relaxed text-white/75 sm:text-base"
          >
            <span className="font-semibold text-white">{fullName}</span> has
            successfully completed{" "}
            <span className="font-semibold uppercase text-[#F4A261]">
              {courseName ? courseName.toUpperCase() : "CERTIFIED"}
            </span>{" "}
            course from{" "}
            <span className="font-semibold text-[#FFFDF7]">Jamia Academy</span>.
          </motion.p>

          <motion.div
            variants={itemVariants}
            className="mt-6 w-full rounded-2xl border border-[#2A9D8F]/30 bg-white/[0.04] p-5 text-left shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
          >
            <div className="flex flex-col gap-3.5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50">
                  Student Name
                </p>
                <p className="mt-1 font-[Poppins] text-lg font-semibold text-white">
                  {fullName}
                </p>
              </div>

              <div className="h-px w-full bg-white/10" aria-hidden="true" />

              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50">
                  Completed Course
                </p>
                <p className="mt-1 font-[Poppins] text-base font-semibold text-[#2A9D8F] sm:text-lg">
                  {courseName || "Certified Course"}
                </p>
              </div>

              <div className="h-px w-full bg-white/10" aria-hidden="true" />

              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50">
                    Issuing Academy
                  </p>
                  <p className="mt-1 text-sm font-medium text-[#FFFDF7]">
                    Jamia Academy
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2A9D8F]/35 bg-[#2A9D8F]/15 px-3 py-1 text-xs font-medium text-[#2A9D8F]">
                  <FiShield className="h-3.5 w-3.5" aria-hidden="true" />
                  Authentic
                </span>
              </div>
            </div>
          </motion.div>

          <motion.div
            variants={itemVariants}
            className="mt-7 flex w-full flex-col gap-3"
          >
            <button
              type="button"
              onClick={() => setIsDownloadOpen(true)}
              className="flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 text-[15px] font-semibold text-[#0d1420] shadow-[0_4px_24px_rgba(255,255,255,0.22)] transition-all duration-300 hover:scale-[1.015] hover:shadow-[0_0_0_1px_rgba(255,255,255,0.5),0_12px_36px_rgba(255,255,255,0.3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2A9D8F]"
            >
              <FiDownload className="h-4 w-4" aria-hidden="true" />
              Download Certificate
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
          </motion.div>
        </motion.div>
      </GlassContainer>

      <DownloadCertificateModal
        open={isDownloadOpen}
        fullName={fullName}
        courseName={courseName}
        onClose={() => setIsDownloadOpen(false)}
      />
    </motion.section>
  );
}

export default SuccessPage;