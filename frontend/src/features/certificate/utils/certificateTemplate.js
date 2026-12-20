import logoUrl from "../../../assets/icons/logo.webp?url";
import poppinsRegularUrl from "../../../assets/fonts/Poppins/Poppins-Regular.woff2?url";
import poppinsSemiBoldUrl from "../../../assets/fonts/Poppins/Poppins-SemiBold.woff2?url";
import poppinsBoldUrl from "../../../assets/fonts/Poppins/Poppins-Bold.woff2?url";
import poppinsExtraBoldUrl from "../../../assets/fonts/Poppins/Poppins-ExtraBold.woff2?url";
import {
  createVerificationQrDataUrl,
  formatCertificateDate,
  formatCourseDuration,
} from "./certificateDisplay";

export const CERTIFICATE_WIDTH = 1200;
export const CERTIFICATE_HEIGHT = 848;

const FONT_FAMILY = "Poppins, Arial, Helvetica, sans-serif";

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function normalizeText(value, fallback = "") {
  const text = typeof value === "string" ? value.trim() : "";
  return text || fallback;
}

function fetchAsDataUrl(url) {
  return fetch(url).then((response) => {
    if (!response.ok) {
      throw new Error(`Unable to load certificate asset (${response.status})`);
    }
    return response.blob();
  }).then(
    (blob) =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error("Unable to read certificate asset"));
        reader.readAsDataURL(blob);
      })
  );
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Unable to load certificate logo"));
    image.src = src;
  });
}

async function loadLogoPng(url) {
  const dataUrl = await fetchAsDataUrl(url);
  const image = await loadImage(dataUrl);
  const sourceWidth = image.naturalWidth || 520;
  const sourceHeight = image.naturalHeight || 180;
  const maxWidth = 520;
  const scale = Math.min(1, maxWidth / sourceWidth);
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");

  if (!context) {
    return dataUrl;
  }

  context.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL("image/png");
}

let templateAssetsPromise = null;

async function loadTemplateAssets() {
  const [logo, regular, semiBold, bold, extraBold] = await Promise.all([
    loadLogoPng(logoUrl),
    fetchAsDataUrl(poppinsRegularUrl),
    fetchAsDataUrl(poppinsSemiBoldUrl),
    fetchAsDataUrl(poppinsBoldUrl),
    fetchAsDataUrl(poppinsExtraBoldUrl),
  ]);

  return { logo, regular, semiBold, bold, extraBold };
}

function getTemplateAssets() {
  if (!templateAssetsPromise) {
    templateAssetsPromise = loadTemplateAssets().catch((error) => {
      templateAssetsPromise = null;
      throw error;
    });
  }
  return templateAssetsPromise;
}

function fitText(text, { baseSize, minSize, maxWidth, charFactor }) {
  const length = Math.max(Array.from(text).length, 1);
  const estimatedSize = Math.floor(maxWidth / (length * charFactor));
  const fontSize = Math.max(minSize, Math.min(baseSize, estimatedSize));
  const estimatedWidth = length * fontSize * charFactor;
  const squeezeAttrs =
    estimatedWidth > maxWidth
      ? ` textLength="${maxWidth}" lengthAdjust="spacingAndGlyphs"`
      : "";

  return { fontSize, squeezeAttrs };
}

function buildFontCss(assets) {
  return `
    @font-face { font-family: "Poppins"; font-style: normal; font-weight: 400; src: url("${assets.regular}") format("woff2"); }
    @font-face { font-family: "Poppins"; font-style: normal; font-weight: 600; src: url("${assets.semiBold}") format("woff2"); }
    @font-face { font-family: "Poppins"; font-style: normal; font-weight: 700; src: url("${assets.bold}") format("woff2"); }
    @font-face { font-family: "Poppins"; font-style: normal; font-weight: 800; src: url("${assets.extraBold}") format("woff2"); }
  `;
}

export async function buildCertificateSvg({ fullName, courseName, certificate }) {
  const assets = await getTemplateAssets();

  const studentName =
    normalizeText(certificate?.fullName || fullName, "Student");
  const course = normalizeText(
    certificate?.courseName || courseName,
    "Certified Course"
  ).toUpperCase();

  const fatherName = normalizeText(certificate?.fatherName);
  const certificateNo = normalizeText(certificate?.certificateNo);
  const registrationNo = normalizeText(certificate?.registrationNo);
  const grade = normalizeText(certificate?.grade);
  const duration = formatCourseDuration(certificate?.durationMonths);
  const issueDate = formatCertificateDate(certificate?.issueDate);
  const courseStartDate = formatCertificateDate(certificate?.courseStartDate);
  const courseEndDate = formatCertificateDate(certificate?.courseEndDate);
  const coursePeriod =
    courseStartDate && courseEndDate
      ? `${courseStartDate} to ${courseEndDate}`
      : courseStartDate || courseEndDate;

  const skills = Array.isArray(certificate?.skills)
    ? certificate.skills
        .map((skill) => normalizeText(skill))
        .filter(Boolean)
    : [];

  const hasRichDetails = Boolean(
    certificate &&
      (certificateNo ||
        registrationNo ||
        fatherName ||
        skills.length > 0 ||
        duration ||
        grade ||
        issueDate ||
        coursePeriod)
  );

  const qrCodeDataUrl =
    hasRichDetails && certificate?.verifyUrl
      ? await createVerificationQrDataUrl(certificate.verifyUrl).catch(() => "")
      : "";

  const nameFit = fitText(studentName.toUpperCase(), {
    baseSize: 58,
    minSize: 30,
    maxWidth: 930,
    charFactor: 0.64,
  });
  const courseFit = fitText(course, {
    baseSize: 42,
    minSize: 26,
    maxWidth: 960,
    charFactor: 0.64,
  });

  const safeNameUpper = escapeXml(studentName.toUpperCase());
  const safeCourse = escapeXml(course);
  const safeAria = escapeXml(`${studentName} certificate from Jamia Academy`);
  const fontCss = buildFontCss(assets);

  const metaMarkup = [];

  if (certificateNo) {
    const fit = fitText(certificateNo, {
      baseSize: 18,
      minSize: 11,
      maxWidth: 270,
      charFactor: 0.62,
    });

    metaMarkup.push(`
  <text x="90" y="104" font-family="${FONT_FAMILY}" font-size="10" font-weight="600" letter-spacing="2" fill="#7A8394">CERTIFICATE NO.</text>
  <text x="90" y="130" font-family="${FONT_FAMILY}" font-size="${fit.fontSize}" font-weight="700" fill="#1F2430"${fit.squeezeAttrs}>${escapeXml(certificateNo)}</text>`);
  }

  if (registrationNo) {
    const fit = fitText(registrationNo, {
      baseSize: 18,
      minSize: 11,
      maxWidth: 270,
      charFactor: 0.62,
    });

    metaMarkup.push(`
  <text x="1110" y="104" text-anchor="end" font-family="${FONT_FAMILY}" font-size="10" font-weight="600" letter-spacing="2" fill="#7A8394">REGISTRATION NO.</text>
  <text x="1110" y="130" text-anchor="end" font-family="${FONT_FAMILY}" font-size="${fit.fontSize}" font-weight="700" fill="#1F2430"${fit.squeezeAttrs}>${escapeXml(registrationNo)}</text>`);
  }

  const detailMarkup = [];
  let detailY = fatherName ? 594 : 586;

  if (skills.length > 0) {
    const skillsText = `Skills: ${skills.join(", ")}`;
    const fit = fitText(skillsText, {
      baseSize: 14,
      minSize: 9,
      maxWidth: 800,
      charFactor: 0.52,
    });

    detailMarkup.push(
      `<text x="90" y="${detailY}" font-family="${FONT_FAMILY}" font-size="${fit.fontSize}" font-weight="500" fill="#3E4757"${fit.squeezeAttrs}>${escapeXml(skillsText)}</text>`
    );
    detailY += 28;
  }

  const summaryParts = [];
  if (duration) {
    summaryParts.push(`Duration: ${duration}`);
  }
  if (grade) {
    summaryParts.push(`Grade: ${grade}`);
  }
  if (issueDate) {
    summaryParts.push(`Issue Date: ${issueDate}`);
  }

  if (summaryParts.length > 0) {
    detailMarkup.push(
      `<text x="90" y="${detailY}" font-family="${FONT_FAMILY}" font-size="14" font-weight="600" fill="#1F2430">${escapeXml(summaryParts.join("   \u2022   "))}</text>`
    );
    detailY += 28;
  }

  if (coursePeriod) {
    detailMarkup.push(
      `<text x="90" y="${detailY}" font-family="${FONT_FAMILY}" font-size="14" font-weight="500" fill="#5B6475">Course Period: ${escapeXml(coursePeriod)}</text>`
    );
  }

  const qrMarkup = qrCodeDataUrl
    ? `
  <g>
    <rect x="940" y="548" width="150" height="150" rx="14" fill="#FFFFFF" stroke="#2A9D8F" stroke-width="1.5" opacity="0.95"/>
    <image href="${qrCodeDataUrl}" x="952" y="560" width="126" height="126" preserveAspectRatio="xMidYMid meet"/>
    <text x="1015" y="714" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="10" font-weight="700" letter-spacing="1.6" fill="#2A9D8F">SCAN TO VERIFY</text>
  </g>`
    : "";

  const fatherMarkup = fatherName
    ? `
  <text x="600" y="430" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="18" font-weight="500" fill="#5B6475">Father&apos;s Name: ${escapeXml(fatherName)}</text>`
    : "";

  const completedY = fatherName ? 468 : 446;
  const courseY = fatherName ? 522 : 504;
  const courseLineY = fatherName ? 556 : 548;
  const footerLineY = hasRichDetails ? 724 : 716;
  const footerTextY = hasRichDetails ? 756 : 752;
  const footerSubY = hasRichDetails ? 782 : 778;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 ${CERTIFICATE_WIDTH} ${CERTIFICATE_HEIGHT}" preserveAspectRatio="xMidYMid meet" style="background:#FBF7EC" role="img" aria-label="${safeAria}">
  <defs>
    <style><![CDATA[${fontCss}]]></style>
    <linearGradient id="certBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFDF7"/>
      <stop offset="55%" stop-color="#FBF7EC"/>
      <stop offset="100%" stop-color="#F1F7F4"/>
    </linearGradient>
    <linearGradient id="nameRule" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#F4A261" stop-opacity="0"/>
      <stop offset="50%" stop-color="#F4A261" stop-opacity="1"/>
      <stop offset="100%" stop-color="#2A9D8F" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="certInnerClip">
      <rect x="48" y="48" width="1104" height="752" rx="12"/>
    </clipPath>
  </defs>

  <rect width="${CERTIFICATE_WIDTH}" height="${CERTIFICATE_HEIGHT}" fill="url(#certBg)"/>

  <circle cx="36" cy="36" r="150" fill="#2A9D8F" opacity="0.06"/>
  <circle cx="1164" cy="812" r="170" fill="#F4A261" opacity="0.08"/>
  <circle cx="1164" cy="36" r="110" fill="#FFD166" opacity="0.08"/>

  <g clip-path="url(#certInnerClip)">
    <g transform="rotate(-30 600 424)" opacity="0.085" aria-hidden="true">
      <text x="600" y="468" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="126" font-weight="800" letter-spacing="8" fill="#2A9D8F">JAMIA ACADEMY</text>
    </g>
  </g>

  <rect x="36" y="36" width="1128" height="776" rx="18" fill="none" stroke="#2A9D8F" stroke-width="3"/>
  <rect x="48" y="48" width="1104" height="752" rx="12" fill="none" stroke="#F4A261" stroke-width="1.5" opacity="0.85"/>

  <image href="${assets.logo}" x="380" y="60" width="440" height="150" preserveAspectRatio="xMidYMid meet"/>
${metaMarkup.join("")}

  <text x="600" y="248" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="25" font-weight="700" letter-spacing="6" fill="#2A9D8F">CERTIFICATE OF COMPLETION</text>

  <line x1="420" y1="268" x2="570" y2="268" stroke="#F4A261" stroke-width="1.5" opacity="0.7"/>
  <rect x="594" y="262" width="12" height="12" rx="2" transform="rotate(45 600 268)" fill="#F4A261"/>
  <line x1="630" y1="268" x2="780" y2="268" stroke="#F4A261" stroke-width="1.5" opacity="0.7"/>

  <text x="600" y="312" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="22" font-weight="400" fill="#5B6475">This is to certify that</text>

  <text x="600" y="384" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${nameFit.fontSize}" font-weight="800" fill="#1F2430"${nameFit.squeezeAttrs}>${safeNameUpper}</text>
  <line x1="430" y1="404" x2="770" y2="404" stroke="url(#nameRule)" stroke-width="2"/>
${fatherMarkup}

  <text x="600" y="${completedY}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="22" font-weight="400" fill="#5B6475">has successfully completed</text>

  <text x="600" y="${courseY}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="${courseFit.fontSize}" font-weight="700" fill="#2A9D8F"${courseFit.squeezeAttrs}>${safeCourse}</text>

  <text x="600" y="${courseLineY}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="22" font-weight="400" fill="#5B6475">course from Jamia Academy.</text>
${detailMarkup.join("")}
${qrMarkup}

  <line x1="100" y1="${footerLineY}" x2="1100" y2="${footerLineY}" stroke="#2A9D8F" stroke-width="1.2" opacity="0.28"/>

  <text x="600" y="${footerTextY}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="16" font-weight="600" letter-spacing="1.3" fill="#2A9D8F">Jamia Academy • 100% Free Courses for Orphans • www.jamiaacademy.in</text>

  <text x="600" y="${footerSubY}" text-anchor="middle" font-family="${FONT_FAMILY}" font-size="12" font-weight="400" letter-spacing="1.6" fill="#7A8394">OFFICIAL CERTIFICATE VERIFICATION • VERIFIED STUDENT RECORD</text>
</svg>`;
}
