export function normalizeDisplayText(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().replace(/\s+/g, " ");
}

export function normalizeText(value) {
  return normalizeDisplayText(value).toLowerCase();
}

export function normalizeIdentityKey(value) {
  return normalizeText(value).replace(/\s+/g, "");
}

export function normalizeCertificateInput(input) {
  const fullName = normalizeDisplayText(input.fullName);
  const fatherName = normalizeDisplayText(input.fatherName);
  const courseName = normalizeDisplayText(input.courseName);

  return {
    fullName,
    fatherName,
    courseName,
    normalizedFullName: normalizeText(fullName),
    normalizedFatherName: normalizeText(fatherName),
    normalizedCourseName: normalizeText(courseName),
    identityFullName: normalizeIdentityKey(fullName),
    identityFatherName: normalizeIdentityKey(fatherName),
  };
}
