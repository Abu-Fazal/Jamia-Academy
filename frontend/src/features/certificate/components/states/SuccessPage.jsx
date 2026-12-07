import { motion } from "motion/react";
import { GlassContainer } from "../GlassContainer";

export const SuccessPage = ({ courseName, fullName, onRestart }) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="text-center py-10"
    >
      <GlassContainer className="p-8 sm:p-12 max-w-md mx-auto animate__bounce">
        <div className="animate-bounce text-green-400 text-5xl mb-6">✅</div>
        <h2 className="text-3xl font-bold text-white mb-4">Congratulations!</h2>
        <p className="text-white/70 text-lg mb-6">
          You have successfully completed the
        </p>
        <div className="bg-[#2D3748]/50 p-4 rounded-xl border border-[#2A9D8F]/30 mb-6">
          <p className="text-[#2A9D8F] font-bold text-xl mb-1">{courseName}</p>
          <p className="text-white/50 text-sm">at Jamia Academy</p>
        </div>
        <p className="text-[#2A9D8F] font-medium mb-8">
          {fullName} - Certificate Verified Successfully
        </p>
        <button
          onClick={onRestart}
          className="px-8 py-3 bg-[#2A9D8F] text-white font-medium rounded-xl hover:bg-[#2D3748] transition-all duration-200 transform hover:scale-105 text-sm"
        >
          Restart Verification
        </button>
      </GlassContainer>
    </motion.div>
  );
};