import { motion } from "motion/react";
import { GlassContainer } from "../GlassContainer";

export const ErrorPage = ({ errorMessage, onRestart }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="text-center py-10"
    >
      <GlassContainer className="p-8 sm:p-12 max-w-md mx-auto">
        <div className="animate-shake text-red-500 text-5xl mb-6">⚠️</div>
        <h2 className="text-2xl font-bold text-white mb-4">Verification Error</h2>
        <p className="text-white/70 mb-6">
          We couldn't process that request. Please try again.
        </p>
        {errorMessage && (
          <div className="bg-[#2D3748]/50 p-4 rounded-xl border border-[#E63946]/30 mb-6 text-left">
            <p className="text-red-400 font-medium text-sm mb-2">Error Details:</p>
            <p className="text-white/60 text-sm">{errorMessage}</p>
          </div>
        )}
        <p className="text-white/60 text-sm mb-8">
          Check your internet connection or try again later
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