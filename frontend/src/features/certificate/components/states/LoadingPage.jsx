import { motion } from "motion/react";
import { GlassContainer } from "../GlassContainer";

export const LoadingPage = () => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="text-center py-10"
    >
      <GlassContainer className="p-8 sm:p-12 max-w-md mx-auto">
        <div className="flex items-center justify-center gap-4 mb-6">
          <div className="animate-spin text-3xl text-[#2A9D8F]">⟳</div>
          <p className="text-white font-medium">Verifying certificate...</p>
        </div>
        <div className="w-full bg-[#2D3748]/30 rounded-full h-2 mb-4">
          <div className="bg-[#2A9D8F] h-2 rounded-full animate-pulse w-1/2"></div>
        </div>
        <p className="text-white/60 text-sm">
          Please wait while we verify your details
        </p>
      </GlassContainer>
    </motion.div>
  );
};