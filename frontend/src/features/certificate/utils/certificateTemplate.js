import QRCode from "qrcode";
import iafUrl from "../../../assets/images/certificate/iaf.png?url";
import iso9001Url from "../../../assets/images/certificate/iso-9001.png?url";
import laurelUrl from "../../../assets/images/certificate/laurel.png?url";
import logoUrl from "../../../assets/images/certificate/logo.png?url";
import ministryLabourUrl from "../../../assets/images/certificate/ministry-labour.png?url";
import msmeUrl from "../../../assets/images/certificate/msme.png?url";
import nitiAayogUrl from "../../../assets/images/certificate/niti-aayog.png?url";
import signatureUrl from "../../../assets/images/certificate/signature.png?url";
import skillIndiaUrl from "../../../assets/images/certificate/skill-india.png?url";

export const CERTIFICATE_WIDTH = 841.9;
export const CERTIFICATE_HEIGHT = 595.3;
export const DEFAULT_CERTIFICATE_VERIFY_URL =
  "https://www.jamiaacademy.in/certificate";

const COLORS = Object.freeze({
  goldDeep: "#806000",
  goldMid: "#BF8F00",
  watermark: "#FFF2CC",
  white: "#FFFFFF",
});

const FONT_BODY = 'Calibri, Carlito, "Segoe UI", Arial, sans-serif';
const FONT_SERIF = 'Constantia, Cambria, "Times New Roman", serif';
const FONT_DISPLAY = 'Algerian, "Cinzel Decorative", Georgia, serif';
const FONT_NAME = 'Verdana, "DejaVu Sans", Geneva, sans-serif';

const ASSET_URLS = Object.freeze({
  iaf: iafUrl,
  iso9001: iso9001Url,
  laurel: laurelUrl,
  logo: logoUrl,
  ministryLabour: ministryLabourUrl,
  msme: msmeUrl,
  nitiAayog: nitiAayogUrl,
  signature: signatureUrl,
  skillIndia: skillIndiaUrl,
});

const MONTHS = Object.freeze([
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
]);

const MINOR_WORDS = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "but",
  "by",
  "for",
  "from",
  "in",
  "into",
  "nor",
  "of",
  "on",
  "onto",
  "or",
  "over",
  "per",
  "the",
  "to",
  "up",
  "via",
  "with",
  "within",
  "without",
]);

const ACRONYMS = new Set([
  "AI",
  "GST",
  "MS",
  "C",
  "C++",
  "SQL",
  "TDS",
  "HTML",
  "CSS",
  "JS",
  "JSON",
  "DCA",
  "ADCA",
  "PGDCA",
  "CCC",
  "OS",
  "PC",
  "IT",
  "MSME",
  "ISO",
  "NITI",
  "IAF",
  "O",
]);

const CHAIN_PATH =
  "M 0 10.72 L 9.03 1.68 H 24.44 L 33.47 10.72 L 42.50 1.68 H 57.91 L 66.94 10.72 L 75.97 1.68 H 91.38 L 100.41 10.72 L 109.44 1.68 H 124.85 L 133.88 10.72 L 142.91 1.68 H 158.32 L 167.35 10.72 L 176.38 1.68 H 191.79 L 200.82 10.72 L 209.85 1.68 H 225.26 L 234.29 10.72 L 243.32 1.68 H 258.73 L 267.76 10.72 L 276.79 1.68 H 292.20 L 301.23 10.72 L 310.26 1.68 H 325.67 L 334.70 10.72 L 343.73 1.68 H 359.14 L 368.17 10.72 L 377.20 1.68 H 392.61 L 401.64 10.72 L 410.67 1.68 H 426.08 L 435.11 10.72 L 444.14 1.68 H 459.55 L 468.58 10.72 L 477.61 1.68 H 493.02 L 502.05 10.72 L 511.08 1.68 H 526.49 L 535.52 10.72 L 544.55 1.68 H 559.96 L 568.99 10.72 L 578.02 1.68 H 593.43 L 602.46 10.72 L 611.49 1.68 H 626.90 L 635.93 10.72 L 644.96 1.68 H 660.37 L 669.40 10.72 L 678.43 1.68 H 693.84 L 702.87 10.72 L 711.90 1.68 H 727.31 L 736.34 10.72 L 745.37 1.68 H 760.78 L 769.81 10.72 L 778.84 1.68 H 794.25 L 803.28 10.72";

function fetchAsDataUrl(url) {
  return fetch(url)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Unable to load certificate asset (${response.status})`);
      }
      return response.blob();
    })
    .then(
      (blob) =>
        new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error("Unable to read certificate asset"));
          reader.readAsDataURL(blob);
        })
    );
}

let templateAssetsPromise = null;

function getTemplateAssets() {
  if (!templateAssetsPromise) {
    templateAssetsPromise = Promise.all(
      Object.entries(ASSET_URLS).map(async ([key, url]) => [key, await fetchAsDataUrl(url)])
    )
      .then((entries) => Object.fromEntries(entries))
      .catch((error) => {
        templateAssetsPromise = null;
        throw error;
      });
  }

  return templateAssetsPromise;
}

function normalizeWhitespace(value) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function svgFontFamily(family) {
  return family.replace(/"/g, "'");
}

function fmt(value) {
  return Number(Number(value).toFixed(3)).toString();
}

let measureContext = null;
const fontMetricsCache = new Map();

function getMeasureContext() {
  if (measureContext) {
    return measureContext;
  }

  if (typeof document === "undefined") {
    return null;
  }

  const canvas = document.createElement("canvas");
  measureContext = canvas.getContext("2d");
  return measureContext;
}

function getFontMetrics(fontFamily, fontWeight) {
  const key = `${fontWeight}|${fontFamily}`;
  if (fontMetricsCache.has(key)) {
    return fontMetricsCache.get(key);
  }

  const context = getMeasureContext();
  let metrics = { ascent: 0.8, descent: 0.2 };
  if (context) {
    context.font = `${fontWeight} 100px ${fontFamily}`;
    const measured = context.measureText("Hg");
    const ascent = Number(measured.fontBoundingBoxAscent);
    const descent = Number(measured.fontBoundingBoxDescent);
    if (Number.isFinite(ascent) && Number.isFinite(descent)) {
      metrics = { ascent: ascent / 100, descent: descent / 100 };
    }
  }

  fontMetricsCache.set(key, metrics);
  return metrics;
}

function measureTextWidth(
  text,
  { fontSize, fontWeight = 400, fontFamily = FONT_BODY, letterSpacing = 0 }
) {
  const value = String(text ?? "");
  const context = getMeasureContext();
  let width = 0;

  if (context) {
    context.font = `${fontWeight} 100px ${fontFamily}`;
    width = (context.measureText(value).width * fontSize) / 100;
  } else {
    width = value.length * fontSize * 0.5;
  }

  if (letterSpacing) {
    width += Array.from(value).length * letterSpacing;
  }

  return width;
}

function getCssBaselineY(top, fontSize, lineHeight, fontFamily, fontWeight) {
  const { ascent, descent } = getFontMetrics(fontFamily, fontWeight);
  const fontHeight = (ascent + descent) * fontSize;
  return top + (lineHeight - fontHeight) / 2 + ascent * fontSize;
}

function titleCasePart(part, isFirstWord) {
  if (!part) {
    return part;
  }

  const upper = part.toUpperCase();
  const lower = part.toLowerCase();

  if (ACRONYMS.has(upper)) {
    return upper;
  }
  if (!isFirstWord && MINOR_WORDS.has(lower)) {
    return lower;
  }
  if (!/[A-Za-z]/.test(part)) {
    return part;
  }
  return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
}

function titleCaseWord(word, isFirstWord) {
  const parts = word.split(/([+/\-&])/);
  return parts
    .map((part) => {
      if (!part) {
        return part;
      }
      if (/^[+/\-&]$/.test(part)) {
        return part;
      }
      return titleCasePart(part, isFirstWord);
    })
    .join("");
}

function formatCourseName(rawValue) {
  const text = normalizeWhitespace(rawValue);
  if (!text) {
    return "";
  }

  const letters = text.replace(/[^A-Za-z]/g, "");
  if (!letters || letters !== letters.toUpperCase()) {
    return text;
  }

  return text
    .split(" ")
    .map((word, index) => titleCaseWord(word, index === 0))
    .join(" ");
}

function ordinalSuffix(day) {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) {
    return "th";
  }

  switch (day % 10) {
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
}

function parseDateParts(value) {
  if (!value) {
    return null;
  }

  let year;
  let month;
  let day;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return null;
    }
    year = value.getUTCFullYear();
    month = value.getUTCMonth() + 1;
    day = value.getUTCDate();
  } else {
    const text = String(value).trim();
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
    if (isoMatch) {
      year = Number(isoMatch[1]);
      month = Number(isoMatch[2]);
      day = Number(isoMatch[3]);
    } else {
      const parsed = new Date(text);
      if (Number.isNaN(parsed.getTime())) {
        return null;
      }
      year = parsed.getUTCFullYear();
      month = parsed.getUTCMonth() + 1;
      day = parsed.getUTCDate();
    }
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return {
    day,
    suffix: ordinalSuffix(day),
    month: MONTHS[month - 1],
    year: String(year),
  };
}

function normalizeSkills(value) {
  let list = [];
  if (Array.isArray(value)) {
    list = value;
  } else if (typeof value === "string") {
    list = value.split(/\r?\n/);
  }

  return list.map(normalizeWhitespace).filter(Boolean);
}

export function normalizeCertificateData({ fullName, courseName, certificate } = {}) {
  const source = certificate || {};

  return {
    registrationNo: normalizeWhitespace(source.registrationNo),
    certificateNo: normalizeWhitespace(source.certificateNo),
    studentName: normalizeWhitespace(source.fullName || fullName || ""),
    courseName: normalizeWhitespace(
      source.courseName || source.courseNameSnapshot || courseName || ""
    ),
    courseSkills: normalizeSkills(
      source.skills ?? source.skillsSnapshot ?? source.courseSkills
    ),
    durationMonths: normalizeWhitespace(
      source.durationMonths ?? source.durationMonthsSnapshot ?? ""
    ),
    grade: normalizeWhitespace(source.grade),
    issueDate: source.issueDate || "",
    status: normalizeWhitespace(source.status).toLowerCase(),
    revokedAt: source.revokedAt || "",
    verificationUrl:
      normalizeWhitespace(
        source.verifyUrl ||
          source.verificationUrl ||
          source.verificationBaseUrl
      ) || DEFAULT_CERTIFICATE_VERIFY_URL,
    qrData: normalizeWhitespace(source.qrData),
  };
}

function buildQrPayload(data) {
  const explicit = normalizeWhitespace(data.qrData);
  if (explicit) {
    return explicit;
  }

  const base = normalizeWhitespace(data.verificationUrl);
  if (!base) {
    return "";
  }

  const params = [];
  if (data.certificateNo) {
    params.push(`certificateNo=${encodeURIComponent(data.certificateNo)}`);
  }
  if (data.registrationNo) {
    params.push(`registrationNo=${encodeURIComponent(data.registrationNo)}`);
  }

  if (!params.length) {
    return base;
  }

  return `${base}${base.includes("?") ? "&" : "?"}${params.join("&")}`;
}

function buildQrMarkup(payload) {
  const x = 616.79;
  const y = 501.21;
  const size = 56.65;
  const frame = `<rect x="${fmt(x + 0.3)}" y="${fmt(y + 0.3)}" width="${fmt(
    size - 0.6
  )}" height="${fmt(size - 0.6)}" rx="2.7" fill="#FFFFFF" stroke="rgba(191,143,0,0.55)" stroke-width="0.6"/>`;

  if (!payload) {
    return frame;
  }

  let qr;
  try {
    qr = QRCode.create(payload, { errorCorrectionLevel: "M" });
  } catch {
    return frame;
  }

  const count = qr.modules.size;
  const quietZone = 4;
  const viewSize = count + quietZone * 2;
  const modules = qr.modules.data;
  const segments = [];

  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (modules[row * count + col]) {
        segments.push(
          `M${col + quietZone} ${row + quietZone}h1v1h-1z`
        );
      }
    }
  }

  const innerInset = 0.6;
  const innerSize = size - innerInset * 2;

  return `${frame}<svg x="${fmt(x + innerInset)}" y="${fmt(y + innerInset)}" width="${fmt(
    innerSize
  )}" height="${fmt(innerSize)}" viewBox="0 0 ${viewSize} ${viewSize}" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges" aria-hidden="true"><rect width="${viewSize}" height="${viewSize}" fill="#FFFFFF"/><path d="${segments.join(
    ""
  )}" fill="#000000"/></svg>`;
}

function wrapPlainWords(text, { fontSize, fontWeight = 400, fontFamily = FONT_BODY, maxWidth }) {
  const words = normalizeWhitespace(text).split(" ").filter(Boolean);
  if (!words.length) {
    return { lines: [], spaceWidth: measureTextWidth(" ", { fontSize, fontWeight, fontFamily }) };
  }

  const spaceWidth = measureTextWidth(" ", { fontSize, fontWeight, fontFamily });
  const lines = [];
  let line = [];
  let lineWidth = 0;

  for (const word of words) {
    const wordWidth = measureTextWidth(word, { fontSize, fontWeight, fontFamily });
    if (!line.length) {
      line.push(word);
      lineWidth = wordWidth;
    } else if (lineWidth + spaceWidth + wordWidth <= maxWidth + 0.01) {
      line.push(word);
      lineWidth += spaceWidth + wordWidth;
    } else {
      lines.push(line);
      line = [word];
      lineWidth = wordWidth;
    }
  }

  if (line.length) {
    lines.push(line);
  }

  return { lines, spaceWidth };
}

function buildWatermarkLines() {
  const fontSize = 8;
  const lineHeight = 10.57;
  const contentWidth = 875.2 - 7.2 * 2;
  const contentHeight = 596.85 - 3.6 * 2;
  const rows = Math.max(1, Math.ceil(contentHeight / lineHeight - 0.001));
  const spaceWidth = measureTextWidth(" ", { fontSize, fontWeight: 400, fontFamily: FONT_BODY });
  const jamiaWidth = measureTextWidth("Jamia", { fontSize, fontWeight: 400, fontFamily: FONT_BODY });
  const academyWidth = measureTextWidth("Academy", { fontSize, fontWeight: 400, fontFamily: FONT_BODY });
  const pairWidth = jamiaWidth + spaceWidth + academyWidth;

  function countLines(copyCount) {
    let lines = 1;
    let lineWidth = 0;

    for (let index = 0; index < copyCount; index += 1) {
      if (lineWidth === 0) {
        lineWidth = pairWidth;
        continue;
      }

      const nextWidth = lineWidth + spaceWidth + pairWidth;
      if (nextWidth <= contentWidth + 0.01) {
        lineWidth = nextWidth;
      } else {
        lines += 1;
        lineWidth = pairWidth;
      }
    }

    return lines;
  }

  let low = 1;
  let high = 8192;
  while (low < high) {
    const mid = Math.floor((low + high + 1) / 2);
    if (countLines(mid) <= rows) {
      low = mid;
    } else {
      high = mid - 1;
    }
  }

  const copyCount = low;
  const lines = [];
  let currentWords = [];
  let currentWidth = 0;

  for (let index = 0; index < copyCount; index += 1) {
    if (!currentWords.length) {
      currentWords = ["Jamia", "Academy"];
      currentWidth = pairWidth;
      continue;
    }

    if (currentWidth + spaceWidth + pairWidth <= contentWidth + 0.01) {
      currentWords.push("Jamia", "Academy");
      currentWidth += spaceWidth + pairWidth;
    } else {
      lines.push(currentWords.join(" "));
      currentWords = ["Jamia", "Academy"];
      currentWidth = pairWidth;
    }
  }

  if (currentWords.length) {
    lines.push(currentWords.join(" "));
  }

  return { lines, lineHeight, fontSize };
}

function buildWatermarkMarkup(prefix) {
  const { lines, lineHeight, fontSize } = buildWatermarkLines();
  const contentLeft = -1.6 + 7.2;
  const contentTop = -2 + 3.6;
  const baselineOffset = getCssBaselineY(0, fontSize, lineHeight, FONT_BODY, 400);
  const textElements = lines
    .map((line, index) => {
      const y = contentTop + index * lineHeight + baselineOffset;
      return `<text x="${fmt(contentLeft)}" y="${fmt(y)}">${escapeXml(line)}</text>`;
    })
    .join("");

  return `<clipPath id="${prefix}-watermarkClip"><rect x="-1.6" y="-2" width="875.2" height="596.85"/></clipPath><g clip-path="url(#${prefix}-watermarkClip)" fill="${
    COLORS.watermark
  }" font-family="${svgFontFamily(
    FONT_BODY
  )}" font-size="8" font-weight="400" aria-hidden="true">${textElements}</g>`;
}

function buildOrnamentsMarkup(prefix) {
  const id = (name) => `${prefix}-${name}`;

  return `<defs>
<pattern id="${id("weaveDetails")}" width="33.47" height="12" patternUnits="userSpaceOnUse">
<g fill="none" stroke="#BF8F00" stroke-width="0.48" stroke-linejoin="miter" stroke-linecap="butt">
<path d="M 4.38 6.31 L 8.42 10.35 H 25.26 L 29.30 6.31"/>
<path d="M 6.40 6.31 L 9.10 9.00 H 24.58 L 27.05 6.31"/>
</g>
<g fill="#BF8F00">
<polygon points="7.75,5.8 14.15,4.42 14.15,7.18"/>
<polygon points="25.72,5.8 19.32,4.42 19.32,7.18"/>
</g>
<ellipse cx="16.735" cy="5.8" rx="1.45" ry="1.45" fill="#FFFFFF" stroke="#BF8F00" stroke-width="0.54"/>
</pattern>
<pattern id="${id("weaveJoints")}" width="33.47" height="12" patternUnits="userSpaceOnUse" patternTransform="translate(-16.735 0)">
<g fill="none" stroke="#BF8F00" stroke-width="0.48" stroke-linejoin="miter">
<polygon points="16.735,0 22.135,5.8 16.735,11.7 11.335,5.8"/>
<polygon points="16.735,1.0 19.835,5.8 16.735,10.6 13.635,5.8"/>
</g>
</pattern>
<clipPath id="${id("chainClipH")}"><rect x="0" y="-0.3" width="769.82" height="12.5"/></clipPath>
<clipPath id="${id("chainClipV")}"><rect x="0" y="-0.3" width="523.22" height="12.5"/></clipPath>
<g id="${id("cornerArrow")}"><polygon points="2.5,2.4 6.6,3.65 4.8,5.5"/></g>
<g id="${id("cornerOrnament")}">
<g fill="none" stroke="#BF8F00" stroke-width="0.5" stroke-linejoin="miter" stroke-linecap="butt">
<path d="M 11.6 0 H 0 V 11.6"/>
<path d="M 11.6 1.35 H 1.35 V 11.6"/>
</g>
<g fill="#BF8F00" stroke="none">
<use href="#${id("cornerArrow")}"/>
<use href="#${id("cornerArrow")}" transform="rotate(90 6.15 6.15)"/>
<use href="#${id("cornerArrow")}" transform="rotate(180 6.15 6.15)"/>
<use href="#${id("cornerArrow")}" transform="rotate(270 6.15 6.15)"/>
</g>
<circle cx="6.15" cy="6.15" r="1.05" fill="#FFFFFF" stroke="#BF8F00" stroke-width="0.54"/>
</g>
<path id="${id("chainPath")}" d="${CHAIN_PATH}" fill="none" stroke="#BF8F00" stroke-width="1.68" stroke-linejoin="miter" stroke-miterlimit="8" stroke-linecap="butt"/>
</defs>
<g aria-hidden="true">
<g transform="translate(36.04 24)">
<rect x="0" y="0" width="769.82" height="12" fill="url(#${id("weaveJoints")})"/>
<rect x="0" y="0" width="769.82" height="12" fill="url(#${id("weaveDetails")})"/>
<g clip-path="url(#${id("chainClipH")})"><use href="#${id("chainPath")}"/></g>
</g>
<g transform="translate(36.04 571.3) scale(1 -1)">
<rect x="0" y="0" width="769.82" height="12" fill="url(#${id("weaveJoints")})"/>
<rect x="0" y="0" width="769.82" height="12" fill="url(#${id("weaveDetails")})"/>
<g clip-path="url(#${id("chainClipH")})"><use href="#${id("chainPath")}"/></g>
</g>
<g transform="matrix(0 1 1 0 24 36.04)">
<rect x="0" y="0" width="523.22" height="12" fill="url(#${id("weaveJoints")})"/>
<rect x="0" y="0" width="523.22" height="12" fill="url(#${id("weaveDetails")})"/>
<g clip-path="url(#${id("chainClipV")})"><use href="#${id("chainPath")}"/></g>
</g>
<g transform="matrix(0 1 -1 0 817.9 36.04)">
<rect x="0" y="0" width="523.22" height="12" fill="url(#${id("weaveJoints")})"/>
<rect x="0" y="0" width="523.22" height="12" fill="url(#${id("weaveDetails")})"/>
<g clip-path="url(#${id("chainClipV")})"><use href="#${id("chainPath")}"/></g>
</g>
<use href="#${id("cornerOrnament")}" transform="translate(24 24)"/>
<use href="#${id("cornerOrnament")}" transform="translate(817.9 24) scale(-1 1)"/>
<use href="#${id("cornerOrnament")}" transform="translate(24 571.3) scale(1 -1)"/>
<use href="#${id("cornerOrnament")}" transform="translate(817.9 571.3) scale(-1 -1)"/>
</g>
<g aria-hidden="true" fill="#806000" stroke="#806000">
<line x1="249.2" y1="248.2" x2="598.6" y2="248.2" stroke-width="0.95"/>
<polygon points="243.45,248.2 246.7,245.15 249.95,248.2 246.7,251.25" stroke="none"/>
<polygon points="604.35,248.2 601.1,245.15 597.85,248.2 601.1,251.25" stroke="none"/>
</g>
<g aria-hidden="true" fill="none" stroke="#806000" stroke-width="0.4">
<path d="M221.25 404.78 V452.55 M222.15 404.78 V452.55"/>
<path d="M326.65 404.78 V452.55 M327.55 404.78 V452.55"/>
<path d="M431.72 404.78 V452.55 M432.62 404.78 V452.55"/>
<path d="M537.13 404.78 V452.55 M538.03 404.78 V452.55"/>
<path d="M642.2 404.78 V452.55 M643.1 404.78 V452.55"/>
<path d="M747.6 404.78 V452.55 M748.5 404.78 V452.55"/>
<path d="M221.25 404.78 H748.5 M222.15 405.55 H748.5"/>
<path d="M221.25 428.35 H748.5 M221.25 429.12 H748.5"/>
<path d="M221.25 451.7 H748.5 M221.25 452.47 H748.5"/>
</g>
<g aria-hidden="true" fill="#806000" stroke="#806000">
<line x1="52.5" y1="537.1" x2="124.9" y2="537.1" stroke-width="0.55"/>
<polygon points="48.5,537.1 50.75,535.55 53.0,537.1 50.75,538.65" stroke="none"/>
<polygon points="129.0,537.1 126.75,535.55 124.5,537.1 126.75,538.65" stroke="none"/>
<line x1="716.0" y1="536.14" x2="787.55" y2="536.14" stroke-width="0.55"/>
<polygon points="712.85,536.14 714.95,534.69 717.05,536.14 714.95,537.59" stroke="none"/>
<polygon points="790.67,536.14 788.57,534.69 786.47,536.14 788.57,537.59" stroke="none"/>
</g>`;
}

function buildImageMarkup(href, x, y, width, height, preserveAspectRatio, extra = "") {
  return `<image href="${href}" x="${fmt(x)}" y="${fmt(y)}" width="${fmt(
    width
  )}" height="${fmt(height)}" preserveAspectRatio="${preserveAspectRatio}"${extra}/>`;
}

function buildSkillsMarkup(skills) {
  if (!skills.length) {
    return "";
  }

  const text = `(${skills.join(", ")})`;
  let fontSize = 9;
  let lineHeight = 11.7;
  let layout;

  for (;;) {
    layout = wrapPlainWords(text, {
      fontSize,
      fontWeight: 400,
      fontFamily: FONT_BODY,
      maxWidth: 748.05,
    });
    if (layout.lines.length * lineHeight <= 42.1 + 0.75 || fontSize <= 6.25) {
      break;
    }
    fontSize = Math.max(6.25, Number((fontSize - 0.25).toFixed(2)));
    lineHeight = Number((fontSize * 1.3).toFixed(2));
  }

  const centerX = 50.65 + 748.05 / 2;
  const textElements = layout.lines
    .map((words, index) => {
      const lineTop = 274.4 + index * lineHeight;
      const baseline = getCssBaselineY(lineTop, fontSize, lineHeight, FONT_BODY, 400);
      return `<text x="${fmt(centerX)}" y="${fmt(baseline)}">${escapeXml(
        words.join(" ")
      )}</text>`;
    })
    .join("");

  return `<g fill="${COLORS.goldDeep}" font-family="${svgFontFamily(
    FONT_BODY
  )}" font-size="${fmt(fontSize)}" font-weight="400" text-anchor="middle">${textElements}</g>`;
}

function buildBodyTokens(data) {
  const segments = [
    {
      text: "This is to certify that the above-mentioned candidate has successfully completed the certificate course in ",
    },
    { text: data.courseName, underline: true },
    { text: " conducted by Jamia Academy for a duration of " },
    { text: data.durationMonths, underline: true },
    { text: " months and has been awarded with Grade - \"" },
    { text: data.grade },
    { text: "\"." },
  ];

  const tokens = [];
  let current = null;

  for (const segment of segments) {
    const text = segment.text || "";
    let index = 0;

    while (index < text.length) {
      if (/\s/.test(text[index])) {
        if (current) {
          tokens.push(current);
          current = null;
        }
        if (tokens.length) {
          tokens[tokens.length - 1].spaceAfter = true;
        }
        while (index < text.length && /\s/.test(text[index])) {
          index += 1;
        }
        continue;
      }

      let end = index;
      while (end < text.length && !/\s/.test(text[end])) {
        end += 1;
      }
      const word = text.slice(index, end);

      if (current) {
        current.runs.push({
          text: word,
          underline: Boolean(segment.underline),
        });
      } else {
        current = {
          runs: [
            {
              text: word,
              underline: Boolean(segment.underline),
            },
          ],
          spaceAfter: false,
        };
      }

      index = end;
    }
  }

  if (current) {
    tokens.push(current);
  }

  return tokens.map((token) => ({
    ...token,
    text: token.runs.map((run) => run.text).join(""),
  }));
}

function wrapBodyTokens(tokens, fontSize, lineHeight) {
  const fontWeight = 400;
  const letterSpacing = -0.03;
  const maxWidth = 762.5;
  const spaceWidth = measureTextWidth(" ", {
    fontSize,
    fontWeight,
    fontFamily: FONT_BODY,
    letterSpacing,
  });
  const lines = [];
  let line = [];
  let lineWidth = 0;

  for (const token of tokens) {
    const width = measureTextWidth(token.text, {
      fontSize,
      fontWeight,
      fontFamily: FONT_BODY,
      letterSpacing,
    });
    const item = { token, width };

    if (!line.length) {
      line.push(item);
      lineWidth = width;
    } else if (lineWidth + spaceWidth + width <= maxWidth + 0.01) {
      line.push(item);
      lineWidth += spaceWidth + width;
    } else {
      lines.push({ items: line, width: lineWidth });
      line = [item];
      lineWidth = width;
    }
  }

  if (line.length) {
    lines.push({ items: line, width: lineWidth });
  }

  return { lines, spaceWidth, letterSpacing, lineHeight };
}

function buildBodyMarkup(data) {
  const tokens = buildBodyTokens(data);
  const maxHeight = 82;
  let fontSize = 18;
  let lineHeight = 23.8;
  let layout = wrapBodyTokens(tokens, fontSize, lineHeight);

  while (layout.lines.length * lineHeight > maxHeight + 0.01 && fontSize > 11.5) {
    fontSize = Math.max(11.5, Number((fontSize - 0.25).toFixed(2)));
    lineHeight = Number((fontSize * 1.322).toFixed(2));
    layout = wrapBodyTokens(tokens, fontSize, lineHeight);
  }

  const { lines, spaceWidth, letterSpacing } = layout;
  const maxWidth = 762.5;
  const left = 39.7;
  const top = 313.2;
  const weight = 400;
  const textParts = [];
  const underlineParts = [];
  let baseline = 0;

  lines.forEach((line, lineIndex) => {
    const isLastLine = lineIndex === lines.length - 1;
    const lineTop = top + lineIndex * lineHeight;
    baseline = getCssBaselineY(lineTop, fontSize, lineHeight, FONT_BODY, weight);

    const naturalWidth = line.width;
    const gap =
      !isLastLine && line.items.length > 1
        ? spaceWidth + Math.max(0, maxWidth - naturalWidth) / (line.items.length - 1)
        : spaceWidth;

    let cursor = left;
    let activeUnderline = null;

    line.items.forEach((item) => {
      const wordX = cursor;
      let runX = wordX;

      item.token.runs.forEach((run) => {
        const runWidth = measureTextWidth(run.text, {
          fontSize,
          fontWeight: weight,
          fontFamily: FONT_BODY,
          letterSpacing,
        });
        const fill = COLORS.goldDeep;
        textParts.push(
          `<tspan x="${fmt(runX)}" y="${fmt(baseline)}" fill="${fill}">${escapeXml(
            run.text
          )}</tspan>`
        );
        runX += runWidth;
      });

      if (item.token.runs.some((run) => run.underline)) {
        if (activeUnderline) {
          activeUnderline.end = wordX + item.width;
        } else {
          activeUnderline = {
            start: wordX,
            end: wordX + item.width,
            baseline,
          };
          underlineParts.push(activeUnderline);
        }
      } else {
        activeUnderline = null;
      }

      cursor += item.width + gap;
    });

    activeUnderline = null;
  });

  const underlineMarkup = underlineParts
    .map(
      (segment) =>
        `<line x1="${fmt(segment.start)}" y1="${fmt(
          segment.baseline + 1.825
        )}" x2="${fmt(segment.end)}" y2="${fmt(
          segment.baseline + 1.825
        )}" stroke="${COLORS.goldDeep}" stroke-width="0.85"/>`
    )
    .join("");

  return `<text font-family="${svgFontFamily(
    FONT_BODY
  )}" font-size="${fmt(fontSize)}" font-weight="${weight}" letter-spacing="${letterSpacing}">${textParts.join(
    ""
  )}</text>${underlineMarkup}`;
}

function buildGradeTableMarkup() {
  const headers = ["S", "A", "B", "C", "D"];
  const ranges = ["> 84%", "75%-84%", "65%-74%", "55%-64%", "40%-54%"];
  const left = 221.25;
  const columnWidth = 526.35 / 5;
  const rowTops = [404.78, 404.78 + 23.57];
  const rowHeights = [23.57, 23.24];
  const fontSize = 18;
  const lineHeight = 18;
  const rows = [];

  for (let rowIndex = 0; rowIndex < 2; rowIndex += 1) {
    const weight = rowIndex === 0 ? 700 : 400;
    const paddingTop = 3.6;
    const contentHeight = rowHeights[rowIndex] - paddingTop;
    const lineTop = rowTops[rowIndex] + paddingTop + (contentHeight - lineHeight) / 2;
    const baseline = getCssBaselineY(
      lineTop,
      fontSize,
      lineHeight,
      FONT_BODY,
      weight
    );
    const values = rowIndex === 0 ? headers : ranges;

    values.forEach((value, columnIndex) => {
      const centerX = left + columnWidth * (columnIndex + 0.5);
      rows.push(
        `<text x="${fmt(centerX)}" y="${fmt(
          baseline
        )}" text-anchor="middle" font-weight="${weight}">${escapeXml(value)}</text>`
      );
    });
  }

  return `<g fill="${COLORS.goldDeep}" font-family="${svgFontFamily(
    FONT_BODY
  )}" font-size="${fontSize}">${rows.join("")}</g>`;
}

function buildIssuedDateMarkup(issueDate) {
  const parsed = parseDateParts(issueDate);
  if (!parsed) {
    return "";
  }

  const dayText = String(parsed.day);
  const suffixText = parsed.suffix;
  const restText = ` ${parsed.month} ${parsed.year}`;
  const fontSize = 8;
  const suffixFontSize = Number((fontSize * 0.72).toFixed(2));
  const lineHeight = 9.8;
  const weight = 700;
  const dayWidth = measureTextWidth(dayText, {
    fontSize,
    fontWeight: weight,
    fontFamily: FONT_BODY,
  });
  const suffixWidth = measureTextWidth(suffixText, {
    fontSize: suffixFontSize,
    fontWeight: weight,
    fontFamily: FONT_BODY,
  });
  const restWidth = measureTextWidth(restText, {
    fontSize,
    fontWeight: weight,
    fontFamily: FONT_BODY,
  });
  const totalWidth = dayWidth + suffixWidth + restWidth;
  const startX = 39.48 + 98.16 / 2 - totalWidth / 2;
  const baseline = getCssBaselineY(526.2, fontSize, lineHeight, FONT_BODY, weight);

  return `<text x="${fmt(startX)}" y="${fmt(
    baseline
  )}" fill="${COLORS.goldDeep}" font-family="${svgFontFamily(
    FONT_BODY
  )}" font-size="${fontSize}" font-weight="${weight}" xml:space="preserve">${escapeXml(
    dayText
  )}<tspan font-size="${fmt(suffixFontSize)}" dy="-2.7">${escapeXml(
    suffixText
  )}</tspan><tspan font-size="${fontSize}" dy="2.7">${escapeXml(
    restText
  )}</tspan></text>`;
}

function fitSingleLine(text, { maxWidth, maxSize, minSize, fontWeight, fontFamily }) {
  let size = maxSize;
  while (
    measureTextWidth(text, {
      fontSize: size,
      fontWeight,
      fontFamily,
    }) >
      maxWidth + 0.6 &&
    size > minSize
  ) {
    size = Math.max(minSize, Number((size - 0.5).toFixed(2)));
  }
  return size;
}

function buildRevokedOverlayMarkup(data) {
  if (data.status !== "revoked") {
    return "";
  }

  const revokedParts = parseDateParts(data.revokedAt);
  const revokedDateLabel = revokedParts
    ? ` on ${revokedParts.day}${revokedParts.suffix} ${revokedParts.month} ${revokedParts.year}`
    : "";

  return `<g role="img" aria-label="Revoked certificate watermark">
<rect x="0" y="0" width="${CERTIFICATE_WIDTH}" height="${CERTIFICATE_HEIGHT}" fill="#B00020" opacity="0.07"/>
<g transform="rotate(-24 420.95 297.65)" aria-hidden="true">
<text x="420.95" y="308" text-anchor="middle" font-family="${svgFontFamily(
    FONT_BODY
  )}" font-size="96" font-weight="700" letter-spacing="10" fill="#B00020" opacity="0.24">REVOKED</text>
</g>
<rect x="60" y="2" width="721.9" height="24" rx="4" fill="#B00020" opacity="0.96"/>
<text x="420.95" y="18.5" text-anchor="middle" font-family="${svgFontFamily(
    FONT_BODY
  )}" font-size="11.5" font-weight="700" letter-spacing="1.2" fill="#FFFFFF">REVOKED CERTIFICATE - NOT VALID FOR VERIFICATION</text>
<text x="420.95" y="564" text-anchor="middle" font-family="${svgFontFamily(
    FONT_BODY
  )}" font-size="10" font-weight="700" fill="#B00020">This certificate was revoked${escapeXml(
    revokedDateLabel
  )}. It is not valid for verification.</text>
</g>`;
}

function buildContentMarkup(data, assets, prefix) {
  const studentName = data.studentName;
  const courseName = formatCourseName(data.courseName);
  const registrationNo = data.registrationNo;
  const certificateNo = data.certificateNo;

  const metaTop = 38.9;
  const metaLineHeight = 13;
  const metaSize = 11;
  const metaBaseline = getCssBaselineY(metaTop, metaSize, metaLineHeight, FONT_BODY, 400);

  const certNoText = `Certificate No.: - ${certificateNo}`;
  const certNoSize = fitSingleLine(certNoText, {
    maxWidth: 160,
    maxSize: 11,
    minSize: 7.5,
    fontWeight: 400,
    fontFamily: FONT_BODY,
  });

  const studentSize = fitSingleLine(studentName, {
    maxWidth: 762.5,
    maxSize: 18,
    minSize: 10,
    fontWeight: 700,
    fontFamily: FONT_NAME,
  });
  const courseSize = fitSingleLine(courseName, {
    maxWidth: 762.5,
    maxSize: 18,
    minSize: 10,
    fontWeight: 700,
    fontFamily: FONT_NAME,
  });

  const bodyFont = svgFontFamily(FONT_BODY);
  const serifFont = svgFontFamily(FONT_SERIF);
  const displayFont = svgFontFamily(FONT_DISPLAY);
  const nameFont = svgFontFamily(FONT_NAME);

  const logoBox = { x: 306.48, y: 33.33, width: 229, height: 77.3 };
  const logoInner = {
    x: logoBox.x - 0.033339 * logoBox.width,
    y: logoBox.y - 0.239641 * logoBox.height,
    width: 1.132055 * logoBox.width,
    height: 1.827086 * logoBox.height,
  };

  const centerX = 420.95;
  const header1Baseline = getCssBaselineY(111.1, 11, 13, FONT_SERIF, 400);
  const header2Baseline = getCssBaselineY(124.3, 11, 13, FONT_SERIF, 400);
  const titleBaseline = getCssBaselineY(141.1, 30, 39.6, FONT_DISPLAY, 400);
  const subtitleBaseline = getCssBaselineY(177, 13, 15.6, FONT_SERIF, 400);
  const awardedBaseline = getCssBaselineY(201.7, 13, 15.6, FONT_SERIF, 400);
  const studentBaseline = getCssBaselineY(222.6, studentSize, 22, FONT_NAME, 700);
  const courseBaseline = getCssBaselineY(251.8, courseSize, 22, FONT_NAME, 700);
  const marksBaseline = getCssBaselineY(418.8, 18, 23.8, FONT_BODY, 400);
  const issuedLabelBaseline = getCssBaselineY(539.6, 9, 11, FONT_BODY, 400);

  const laurelWidth = 23.4;
  const laurelHeight = 48.75;
  const laurelTop = 506;
  const dateRightCenter = 115.32 + laurelWidth / 2;
  const signRightCenter = 779.33 + laurelWidth / 2;

  const signatureCx = 719.7 + 55.7 / 2;
  const signatureCy = 498.85 + 44.95 / 2;

  const qrPayload = buildQrPayload(data);

  const accreditationLogos = [
    {
      key: "labour",
      href: assets.ministryLabour,
      x: 167.69,
      y: 501.21,
      width: 56.65,
      height: 56.65,
      alt: "Ministry of Labour and Employment, Government of India",
    },
    {
      key: "msme",
      href: assets.msme,
      x: 235.76,
      y: 501.21,
      width: 57.56,
      height: 56.65,
      alt: "MSME, Government of India",
    },
    {
      key: "iso",
      href: assets.iso9001,
      x: 295.886,
      y: 500.356,
      width: 74.3,
      height: 58.357,
      alt: "ISO 9001:2015 Certified",
    },
    {
      key: "iaf",
      href: assets.iaf,
      x: 369.345,
      y: 498.907,
      width: 81.34,
      height: 61.257,
      alt: "International Accreditation Forum",
    },
    {
      key: "niti",
      href: assets.nitiAayog,
      x: 458.925,
      y: 500.53,
      width: 58.01,
      height: 58.01,
      alt: "NITI Aayog, Government of India",
    },
    {
      key: "skill",
      href: assets.skillIndia,
      x: 526.95,
      y: 499.64,
      width: 59.79,
      height: 59.79,
      alt: "Skill India",
    },
  ];

  return `<clipPath id="${prefix}-logoClip"><rect x="${logoBox.x}" y="${
    logoBox.y
  }" width="${logoBox.width}" height="${logoBox.height}"/></clipPath>
<text x="46.9" y="${fmt(
    metaBaseline
  )}" font-family="${bodyFont}" font-size="${metaSize}" font-weight="400" fill="${
    COLORS.goldDeep
  }" xml:space="preserve">Regd. No.: - <tspan fill="${
    COLORS.goldDeep
  }">${escapeXml(registrationNo)}</tspan></text>
<text x="633.4" y="${fmt(
    metaBaseline
  )}" font-family="${bodyFont}" font-size="${fmt(
    certNoSize
  )}" font-weight="400" fill="${COLORS.goldDeep}" xml:space="preserve">Certificate No.: - <tspan fill="${
    COLORS.goldDeep
  }">${escapeXml(certificateNo)}</tspan></text>
<g clip-path="url(#${prefix}-logoClip)">${buildImageMarkup(
    assets.logo,
    logoInner.x,
    logoInner.y,
    logoInner.width,
    logoInner.height,
    "none"
  )}</g>
<g fill="${
    COLORS.goldDeep
  }" text-anchor="middle" font-family="${serifFont}" font-size="11" font-weight="400">
<text x="${centerX}" y="${fmt(
    header1Baseline
  )}">ISO CERTIFIED INSTITUTE. REGD. IN GOVT OF INDIA (MINISTRY OF MSME)</text>
<text x="${centerX}" y="${fmt(
    header2Baseline
  )}">GOVT. OF NCT DELHI (DEPT. OF EDUCATION)</text>
</g>
<text x="${centerX}" y="${fmt(
    titleBaseline
  )}" text-anchor="middle" font-family="${displayFont}" font-size="30" font-weight="400" fill="${
    COLORS.goldDeep
  }">CERTIFICATE</text>
<g fill="${
    COLORS.goldDeep
  }" text-anchor="middle" font-family="${serifFont}" font-size="13" font-weight="400">
<text x="${centerX}" y="${fmt(subtitleBaseline)}">CUM MARKSHEET</text>
<text x="${centerX}" y="${fmt(
    awardedBaseline
  )}">THIS CERTIFICATE IS AWARDED TO</text>
</g>
<text x="${centerX}" y="${fmt(
    studentBaseline
  )}" text-anchor="middle" font-family="${nameFont}" font-size="${fmt(
    studentSize
  )}" font-weight="700" fill="${COLORS.goldDeep}">${escapeXml(studentName)}</text>
<text x="${centerX}" y="${fmt(
    courseBaseline
  )}" text-anchor="middle" font-family="${nameFont}" font-size="${fmt(
    courseSize
  )}" font-weight="700" fill="${COLORS.goldDeep}">${escapeXml(courseName)}</text>
${buildSkillsMarkup(data.courseSkills)}
${buildBodyMarkup(data)}
<text x="${fmt(
    39.7 + 36
  )}" y="${fmt(marksBaseline)}" font-family="${bodyFont}" font-size="18" font-weight="400" fill="${
    COLORS.goldDeep
  }">MARKS GRADE &gt;</text>
${buildGradeTableMarkup()}
${buildQrMarkup(qrPayload)}
${buildImageMarkup(
    assets.laurel,
    39.48,
    laurelTop,
    laurelWidth,
    laurelHeight,
    "xMidYMid meet"
  )}
<g transform="translate(${fmt(dateRightCenter * 2)} 0) scale(-1 1)">${buildImageMarkup(
    assets.laurel,
    115.32,
    laurelTop,
    laurelWidth,
    laurelHeight,
    "xMidYMid meet"
  )}</g>
${buildImageMarkup(
    assets.laurel,
    703.49,
    laurelTop,
    laurelWidth,
    laurelHeight,
    "xMidYMid meet"
  )}
<g transform="translate(${fmt(signRightCenter * 2)} 0) scale(-1 1)">${buildImageMarkup(
    assets.laurel,
    779.33,
    laurelTop,
    laurelWidth,
    laurelHeight,
    "xMidYMid meet"
  )}</g>
${buildIssuedDateMarkup(data.issueDate)}
<g fill="${COLORS.goldDeep}" text-anchor="middle" font-family="${bodyFont}" font-size="9" font-weight="400">
<text x="${fmt(39.48 + 98.16 / 2)}" y="${fmt(
    issuedLabelBaseline
  )}">Issued Date</text>
<text x="${fmt(703.49 + 98.15 / 2)}" y="${fmt(
    issuedLabelBaseline
  )}">Signature</text>
</g>
<g transform="rotate(-24.33 ${fmt(signatureCx)} ${fmt(signatureCy)})">${buildImageMarkup(
    assets.signature,
    719.7,
    498.85,
    55.7,
    44.95,
    "xMidYMid meet"
  )}</g>
<g aria-label="Accreditations and affiliations">${accreditationLogos
    .map((logo) => {
      const image = buildImageMarkup(
        logo.href,
        logo.x,
        logo.y,
        logo.width,
        logo.height,
        "xMidYMid meet"
      );
      return image.replace("<image ", `<image aria-label="${escapeXml(logo.alt)}" `);
    })
    .join("")}</g>`;
}

export async function buildCertificateSvg({
  fullName,
  courseName,
  certificate,
  idPrefix = "ja-cert",
  embedAssets = true,
} = {}) {
  const assets = embedAssets ? await getTemplateAssets() : ASSET_URLS;
  const data = normalizeCertificateData({ fullName, courseName, certificate });
  const prefix = String(idPrefix || "ja-cert").replace(/[^A-Za-z0-9_-]/g, "") || "ja-cert";
  const ariaLabel = escapeXml(
    `${data.studentName || "Student"} certificate from Jamia Academy`
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CERTIFICATE_WIDTH}" height="${CERTIFICATE_HEIGHT}" viewBox="0 0 ${CERTIFICATE_WIDTH} ${CERTIFICATE_HEIGHT}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${ariaLabel}" style="background:#FFFFFF">
<title>Jamia Academy Certificate - ${escapeXml(data.studentName || "Student")}</title>
<defs>
<clipPath id="${prefix}-pageClip"><rect width="${CERTIFICATE_WIDTH}" height="${CERTIFICATE_HEIGHT}"/></clipPath>
</defs>
<g clip-path="url(#${prefix}-pageClip)">
<rect width="${CERTIFICATE_WIDTH}" height="${CERTIFICATE_HEIGHT}" fill="#FFFFFF"/>
${buildWatermarkMarkup(prefix)}
${buildOrnamentsMarkup(prefix)}
${buildContentMarkup(data, assets, prefix)}
${buildRevokedOverlayMarkup(data)}
</g>
</svg>`;
}
