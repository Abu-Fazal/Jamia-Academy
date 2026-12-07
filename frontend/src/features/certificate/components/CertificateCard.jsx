import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { GlassContainer } from "./GlassContainer";
import { FormFields } from "./FormFields";
import { VerifyButton } from "./VerifyButton";
import { INITIAL_FORM_STATE } from "../data/certificate.data";
import {
  validateCertificateField,
  validateCertificateForm,
  isCertificateFormValid,
  sanitizeCertificateFormData,
} from "../utils/validation";
import { certCardVariants } from "../motion/certificate.motion";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, "");

async function verifyCertificateRequest(formData) {
  const response = await fetch(`${API_BASE_URL}/api/certificates/verify`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(formData),
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  return {
    ok: response.ok,
    status: response.status,
    data,
  };
}

export function CertificateCard() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState(INITIAL_FORM_STATE);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleChange = useCallback((event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const message = validateCertificateField(name, value);
      if (!message) {
        const { [name]: _omit, ...rest } = prev;
        return rest;
      }
      return { ...prev, [name]: message };
    });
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
      if (isSubmitting) return;

      const validationErrors = validateCertificateForm(formData);
      setErrors(validationErrors);

      if (!isCertificateFormValid(validationErrors)) {
        return;
      }

      setIsSubmitting(true);

      try {
        const cleanData = sanitizeCertificateFormData(formData);
        const result = await verifyCertificateRequest(cleanData);

        if (result.ok && result.data?.success && result.data?.data?.fullName) {
          const successPayload = {
            fullName: result.data.data.fullName,
            courseName: result.data.data.courseName,
            message: result.data.message || "",
          };
          sessionStorage.setItem("jamia_cert_success", JSON.stringify(successPayload));
          navigate("/certificate/success", { state: successPayload });
          return;
        }

        if (result.status === 404) {
          const notFoundPayload = {
            fullName: cleanData.fullName,
            courseName: cleanData.courseName,
            message:
              result.data?.message ||
              "No student found with the provided details for this course at Jamia Academy.",
          };
          sessionStorage.setItem("jamia_cert_not_found", JSON.stringify(notFoundPayload));
          navigate("/certificate/not-found", { state: notFoundPayload });
          return;
        }

        const errorPayload = {
          errorMessage:
            result.data?.message ||
            "Unable to verify certificate right now. Please try again later.",
          statusCode: result.status,
        };
        sessionStorage.setItem("jamia_cert_error", JSON.stringify(errorPayload));
        navigate("/certificate/error", { state: errorPayload });
      } catch (err) {
        const errorPayload = {
          errorMessage:
            err?.message && err.message !== "Failed to fetch"
              ? err.message
              : "Network error while contacting verification service. Please try again.",
          statusCode: 0,
        };
        sessionStorage.setItem("jamia_cert_error", JSON.stringify(errorPayload));
        navigate("/certificate/error", { state: errorPayload });
      } finally {
        setIsSubmitting(false);
      }
    },
    [formData, isSubmitting, navigate]
  );

  return (
    <motion.div
      variants={certCardVariants}
      initial="hidden"
      animate="visible"
      className="w-full max-w-[440px]"
    >
      <GlassContainer className="p-7 sm:p-9">
        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5">
          <FormFields
            formData={formData}
            errors={errors}
            onChange={handleChange}
            onBlur={handleBlur}
            disabled={isSubmitting}
          />

          <VerifyButton isSubmitting={isSubmitting} disabled={false} />
        </form>
      </GlassContainer>
    </motion.div>
  );
}
