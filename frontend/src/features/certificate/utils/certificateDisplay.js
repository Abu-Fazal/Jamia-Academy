import QRCode from "qrcode";

export const CERTIFICATE_VERIFY_BASE_URL =
  "https://www.jamiaacademy.in/certificate";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatCertificateDate(value) {
  if (!value) {
    return "";
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = MONTH_NAMES[date.getUTCMonth()];
  const year = date.getUTCFullYear();

  return `${day} ${month} ${year}`;
}

export function formatCourseDuration(months) {
  const numeric = Number(months);
  if (!Number.isFinite(numeric) || numeric < 1) {
    return "";
  }

  const rounded = Math.round(numeric);
  return `${rounded} ${rounded === 1 ? "Month" : "Months"}`;
}

export function buildCertificateVerifyUrl(token, baseUrl) {
  const configuredBaseUrl =
    typeof baseUrl === "string" ? baseUrl.trim().replace(/\/+$/, "") : "";
  const verifyBaseUrl = configuredBaseUrl || CERTIFICATE_VERIFY_BASE_URL;
  const normalizedToken = typeof token === "string" ? token.trim() : "";
  if (!normalizedToken) {
    return verifyBaseUrl;
  }

  return `${verifyBaseUrl}?token=${encodeURIComponent(normalizedToken)}`;
}

export function createVerificationQrDataUrl(value) {
  return QRCode.toDataURL(value, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 320,
    color: {
      dark: "#1F2430",
      light: "#FFFFFF",
    },
  });
}
