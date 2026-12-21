import { useMemo } from "react";
import { Navigate, useLocation } from "react-router-dom";
import {
  CertificatePreview,
  CertificatePrintButton,
} from "../CertificatePreview";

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

  const { fullName, courseName, certificate } = resolvedData;

  return (
    <section
      aria-label="Verified certificate"
      className="flex w-full max-w-[1040px] flex-col items-center gap-6"
    >
      <CertificatePreview
        fullName={fullName}
        courseName={courseName}
        certificate={certificate}
      />
      <CertificatePrintButton
        fullName={fullName}
        courseName={courseName}
        certificate={certificate}
      />
    </section>
  );
}

export default SuccessPage;
