import { motion } from "motion/react";
import { GlassContainer } from "../GlassContainer";
import { LoadingSpinner } from "../LoadingSpinner";
import { useCertificateReducedMotion } from "../../hooks/useCertificateReducedMotion";
import {
  getCertResultBadgeVariants,
  getCertResultContainerVariants,
  getCertResultItemVariants,
} from "../../motion/certificate.motion";

export function LoadingPage() {
  const prefersReducedMotion = useCertificateReducedMotion();
  const containerVariants = getCertResultContainerVariants(prefersReducedMotion);
  const itemVariants = getCertResultItemVariants(prefersReducedMotion);
  const badgeVariants = getCertResultBadgeVariants(prefersReducedMotion);

  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-busy="true"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="w-full max-w-[440px]"
    >
      <GlassContainer className="p-8 text-center sm:p-10">
        <motion.div
          variants={badgeVariants}
          className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-[#2A9D8F]/40 bg-[#2A9D8F]/15 text-[#2A9D8F] shadow-[0_0_28px_rgba(42,157,143,0.28)]"
        >
          <LoadingSpinner className="h-7 w-7" />
        </motion.div>

        <motion.h2
          variants={itemVariants}
          className="font-[Poppins] text-2xl font-bold tracking-wide text-white"
        >
          Verifying Certificate
        </motion.h2>

        <motion.p
          variants={itemVariants}
          className="mt-2.5 text-sm leading-relaxed text-white/70"
        >
          Checking Jamia Academy records for your submitted details.
        </motion.p>

        <motion.div
          variants={itemVariants}
          className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-white/10"
        >
          <motion.div
            className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#2A9D8F] via-[#F4A261] to-[#2A9D8F]"
            animate={
              prefersReducedMotion
                ? undefined
                : { x: ["-100%", "200%"] }
            }
            transition={{
              duration: 1.4,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        </motion.div>

        <motion.p
          variants={itemVariants}
          className="mt-4 text-xs text-white/50"
        >
          Please wait a moment...
        </motion.p>
      </GlassContainer>
    </motion.div>
  );
}

export default LoadingPage;