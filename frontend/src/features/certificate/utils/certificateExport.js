import {
  CERTIFICATE_HEIGHT,
  CERTIFICATE_WIDTH,
  buildCertificateSvg,
} from "./certificateTemplate";

export const CERTIFICATE_FORMATS = [
  {
    id: "png",
    label: "PNG",
    extension: "png",
    mimeType: "image/png",
    description: "Best quality, ready to share",
  },
  {
    id: "jpg",
    label: "JPG",
    extension: "jpg",
    mimeType: "image/jpeg",
    description: "Smaller file size",
    quality: 0.95,
  },
  {
    id: "svg",
    label: "SVG",
    extension: "svg",
    mimeType: "image/svg+xml",
    description: "Infinite scaling vector",
  },
  {
    id: "pdf",
    label: "PDF",
    extension: "pdf",
    mimeType: "application/pdf",
    description: "Print ready document",
  },
  {
    id: "webp",
    label: "WEBP",
    extension: "webp",
    mimeType: "image/webp",
    description: "Modern compact image",
    quality: 0.95,
  },
];

export const DEFAULT_CERTIFICATE_FORMAT = "png";

const FORMAT_MAP = CERTIFICATE_FORMATS.reduce((map, format) => {
  map[format.id] = format;
  return map;
}, {});

const RASTER_SCALE = 2;

export function buildCertificateFileName(fullName, extension) {
  const cleaned = String(fullName || "Student")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  return `${cleaned || "STUDENT"}-CERTIFICATE.${extension}`;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Unable to render the certificate image"));
    image.src = src;
  });
}

async function rasterizeSvg(svg) {
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  try {
    const image = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = CERTIFICATE_WIDTH * RASTER_SCALE;
    canvas.height = CERTIFICATE_HEIGHT * RASTER_SCALE;

    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("This browser cannot generate certificate images");
    }

    context.fillStyle = "#FFFFFF";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Unable to generate the certificate file"));
          return;
        }
        resolve(blob);
      },
      mimeType,
      quality
    );
  });
}

function triggerDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();

  setTimeout(() => {
    anchor.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}

export async function downloadCertificate({ fullName, courseName, format }) {
  const selected = FORMAT_MAP[format] || FORMAT_MAP[DEFAULT_CERTIFICATE_FORMAT];

  if (typeof document !== "undefined" && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Continue with embedded certificate fonts.
    }
  }

  const svg = await buildCertificateSvg({ fullName, courseName });
  let blob;

  if (selected.id === "svg") {
    blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  } else if (selected.id === "pdf") {
    const canvas = await rasterizeSvg(svg);
    const imageData = canvas.toDataURL("image/jpeg", 0.95);
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
      compress: true,
    });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const ratio = Math.min(
      pageWidth / CERTIFICATE_WIDTH,
      pageHeight / CERTIFICATE_HEIGHT
    );
    const drawWidth = CERTIFICATE_WIDTH * ratio;
    const drawHeight = CERTIFICATE_HEIGHT * ratio;
    pdf.addImage(
      imageData,
      "JPEG",
      (pageWidth - drawWidth) / 2,
      (pageHeight - drawHeight) / 2,
      drawWidth,
      drawHeight,
      undefined,
      "FAST"
    );
    blob = pdf.output("blob");
  } else {
    const canvas = await rasterizeSvg(svg);
    blob = await canvasToBlob(canvas, selected.mimeType, selected.quality);
    if (blob.type && blob.type !== selected.mimeType) {
      throw new Error(`${selected.label} export is not supported by this browser`);
    }
  }

  const fileName = buildCertificateFileName(fullName, selected.extension);
  triggerDownload(blob, fileName);

  return { fileName, size: blob.size };
}
