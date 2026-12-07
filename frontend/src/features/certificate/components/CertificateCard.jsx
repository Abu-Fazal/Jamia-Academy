import { useCallback, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { GlassContainer } from "./GlassContainer";
import { FormFields } from "./FormFields";
import { VerifyButton } from "./VerifyButton";
import {
  INITIAL_FORM_STATE,
  STATUS_MESSAGES,
} from "../data/certificate.data";
import { validateCertificateField, validateCertificateForm, isCertificateFormValid, sanitizeCertificateFormData } from "../utils/validation";
import { certCardVariants } from "../motion/certificate.motion";

// New: API base URL from environment variable
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/";

/**
 * Handles certificate verification by calling the backend API.
 * Sends form data to POST /api/certificates/verify and returns the response.
 *
 * @param {Object} formData - Clean form data { fullName, fatherName, courseName, phone? }
 * @returns {Promise<Object>} - { success: boolean, data: { fullName, courseName? }, message: string }
 */
async function handleCertificateVerification(formData) {
  try {
    const response = await fetch(`${API_BASE_URL}api/certificates/verify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(formData),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Server error");
    }

    return {
      success: data.verified === true,
      data: data.data || {},
      message: data.message || "",
    };
  } catch (error) {
    console.error("Certificate verification error:", error);
    return {
      success: false,
      data: {},
      message: error.message || "Failed to verify certificate. Please try again.",
    };
  }
}

export function CertificateCard() {
  const [formData, setFormData] = useState(INITIAL_FORM_STATE);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState(null); // 'success' | 'error' | null
  const [successData, setSuccessData] = useState({}); // To store verified student data

  const handleChange = useCallback((event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setStatus(null);
  }, []);

  const handleBlur = useCallback((event) => {
    const { name, value } = event.target;
    setErrors((prev) => {
      const message = validateCertificateField(name, value);
      if (!message) {
        const { [name]: _omit, ...rest } = prev;
        return rest;
      }
      return { ...prev, [name]: message };
    });
  }, []);

  const handleSubmit = useCallback(
    async (event) => {
      event.preventDefault();

      const validationErrors = validateCertificateForm(formData);
      setErrors(validationErrors);

      if (!isCertificateFormValid(validationErrors)) {
        setStatus("error");
        return;
      }

      setIsSubmitting(true);
      setStatus(null);

      try {
        const cleanData = sanitizeCertificateFormData(formData);
        const response = await handleCertificateVerification(cleanData);
        
        if (response.success && response.data.fullName) {
          setStatus("success");
          // Store the success data for display in the UI
          setSuccessData(response.data);
        } else {
          setStatus("error");
        }
      } catch {
        setStatus("error");
      } finally {
        setIsSubmitting(false);
      }
    },
    [formData]
  );

  return (
    <motion.div
      variants={certCardVariants}
      initial="hidden"
      animate="visible"
      className="w-full max-w-[440px]"
    >
      <GlassContainer className="p-7 sm:p-9">
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6">
          <FormFields
            formData={formData}
            errors={errors}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={isSubmitting}
          />

          <VerifyButton isSubmitting={isSubmitting} disabled={false} />

          <AnimatePresence mode="wait">
            {status && (
              <motion.p
                key={status}
                role="status"
                aria-live="polite"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.3 }}
                className={`text-center text-sm font-medium ${status === "success" ? "text-[#2A9D8F]" : "text-[#E63946]"
                  }`}
              >
                {status === "success"
                  ? (
                      <div className="mb-2">
                        <p className="font-medium text-white">
                          {successData.fullName || "Student verified"}
                        </p>
                        <p className="text-white/60 mt-1">
                          Course: {successData.courseName || "Completed course"}
                        </p>
                      </div>
                    )
                    : STATUS_MESSAGES.errorBody}
              </motion.p>
            )}
          </AnimatePresence>
        </form>
      </GlassContainer>
    </motion.div>
  );
}
