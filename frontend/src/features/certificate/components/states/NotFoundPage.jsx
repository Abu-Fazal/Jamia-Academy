import { motion } from "motion/react";
import { GlassContainer } from "../GlassContainer";

export const NotFoundPage = ({ fullName, courseName, onRestart }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="text-center py-10"
    >
      <GlassContainer className="p-8 sm:p-12 max-w-md mx-auto animate__shakeX">
        <div className="animate-shake text-red-500 text-5xl mb-6">❌</div>
        <h2 className="text-2xl font-bold text-white mb-4">Student Not Found</h2>
        <p className="text-white/70 mb-6">
          No matching student record found with the provided details.
        </p>
        <div className="bg-[#2D3748]/50 p-4 rounded-xl border border-[#E63946]/30 mb-6">
          <p className="text-white/50 text-sm mb-1">Entered Details:</p>
          <p className="text-white font-medium text-sm">{fullName}</p>
          <p className="text-white font-medium text-sm">{courseName}</p>
        </div>
        <p className="text-red-400 text-sm mb-8">
          Please check the spelling and try again
        </p>
        <button
          onClick={onRestart}
          className="px-8 py-3 bg-[#2A9D8F] text-white font-medium rounded-xl hover:bg-[#2D3748] transition-all duration-200 transform hover:scale-105 text-sm"
        >
          Try Again
        </button>
      </GlassContainer>
    </motion.div>
  );
};