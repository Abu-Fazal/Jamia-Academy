import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion as Motion } from "motion/react";
import { GlassContainer } from "./GlassContainer";
import { FormFields } from "./FormFields";
import { VerifyButton } from "./VerifyButton";
import { LoadingPage } from "./states/LoadingPage";
import {
  INITIAL_FORM_STATE,
  STATUS_MESSAGES,
} from "../data/certificate.data";
import {
  courseOptions as staticCourseOptions,
  mergeCourseOptions,
} from "../data/courseOptions";
import {
  validateCertificateField,
  validateCertificateForm,
  isCertificateFormValid,
  sanitizeCertificateFormData,
} from "../utils/validation";
import { certCardVariants } from "../motion/certificate.motion";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/+$/,
  ""
);

function saveSessionState(key, payload) {
  try {
    sessionStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private mode failures
  }
}

async function verifyCertificateRequest(formData) {
  const response = await fetch(`${API_BASE_URL}/api/v1/certificates/verify`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(formData),
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  return {
    ok: response.ok,
    status: response.status,
    success: data?.success === true,
    data: data?.data || {},
    message: data?.message || "",
  };
}

async function fetchPublicCourses(signal) {
  const response = await fetch(`${API_BASE_URL}/api/v1/certificates/courses`, {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
    signal,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload?.success !== true) {
    return [];
  }
  return Array.isArray(payload?.data?.courses) ? payload.data.courses : [];
}

export function CertificateCard() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState(INITIAL_FORM_STATE);
  const [courseOptions, setCourseOptions] = useState(staticCourseOptions);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let isActive = true;

    fetchPublicCourses(controller.signal)
      .then((courses) => {
        if (isActive && courses.length > 0) {
          setCourseOptions(mergeCourseOptions(courses, staticCourseOptions));
        }
      })
      .catch(() => {
        // Keep the static fallback list when the public course endpoint is unavailable.
      });

    return () => {
      isActive = false;
      controller.abort();
    };
  }, []);

  const handleChange = useCallback((event) => {
    const { name, value } = event.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    setErrors((prev) => {
      if (!prev[name]) return prev;
      const nextMessage = validateCertificateField(name, value);
      if (!nextMessage) {
        const { [name]: _omit, ...rest } = prev;
        return rest;
      }
      return { ...prev, [name]: nextMessage };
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

        if (result.ok && result.success && result.data?.fullName) {
          const successPayload = {
            fullName: result.data.fullName,
            courseName: result.data.courseName || cleanData.courseName,
            certificate: result.data.certificate || null,
            message: result.message || "Certificate verified successfully",
          };
          saveSessionState("jamia_cert_success", successPayload);
          setFormData(INITIAL_FORM_STATE);
          setErrors({});

          const certificateNo =
            result.data.certificate?.certificateNo ||
            result.data.certificateNo ||
            "";
          if (certificateNo) {
            navigate(
              `/certificate/success?certificateNo=${encodeURIComponent(certificateNo)}`,
              { state: successPayload }
            );
          } else {
            navigate("/certificate/success", { state: successPayload });
          }
          return;
        }

        if (result.status === 404) {
          const notFoundPayload = {
            fullName: cleanData.fullName,
            courseName: cleanData.courseName,
            message:
              result.message ||
              "Record Not Found! Please verify your details and try again, or contact Jamia Academy for further assistance.",
          };
          saveSessionState("jamia_cert_not_found", notFoundPayload);
          navigate("/certificate/not-found", { state: notFoundPayload });
          return;
        }

        const errorPayload = {
          errorMessage: result.message || STATUS_MESSAGES.errorBody,
        };
        saveSessionState("jamia_cert_error", errorPayload);
        navigate("/certificate/error", { state: errorPayload });
      } catch (error) {
        const errorPayload = {
          errorMessage: error?.message || STATUS_MESSAGES.errorBody,
        };
        saveSessionState("jamia_cert_error", errorPayload);
        navigate("/certificate/error", { state: errorPayload });
      }
    },
    [formData, isSubmitting, navigate]
  );

  return (
    <AnimatePresence mode="wait">
      {isSubmitting ? (
        <Motion.div
          key="certificate-loading"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ duration: 0.25 }}
          className="flex w-full justify-center"
        >
          <LoadingPage />
        </Motion.div>
      ) : (
        <Motion.div
          key="certificate-form"
          variants={certCardVariants}
          initial="hidden"
          animate="visible"
          exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.2 } }}
          className="w-full max-w-[440px]"
        >
          <GlassContainer className="p-7 sm:p-9">
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-6"
            >
              <FormFields
                formData={formData}
                errors={errors}
                onChange={handleChange}
                onBlur={handleBlur}
                disabled={isSubmitting}
                courseOptions={courseOptions}
              />

              <VerifyButton isSubmitting={isSubmitting} disabled={false} />
            </form>
          </GlassContainer>
        </Motion.div>
      )}
    </AnimatePresence>
  );
}
