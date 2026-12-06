export function normalizeDisplayText(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().replace(/\s+/g, " ");
}

export function normalizeText(value) {
  return normalizeDisplayText(value).toLowerCase();
}

export function normalizePhone(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().replace(/[\s-]/g, "");
}

export function normalizeCertificateInput(input) {
  const fullName = normalizeDisplayText(input.fullName);
  const fatherName = normalizeDisplayText(input.fatherName);
  const courseName = normalizeDisplayText(input.courseName);
  const phone = normalizePhone(input.phone ?? "");

  return {
    fullName,
    fatherName,
    courseName,
    phone,
    normalizedFullName: normalizeText(fullName),
    normalizedFatherName: normalizeText(fatherName),
    normalizedCourseName: normalizeText(courseName),
  };
}
