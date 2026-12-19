import { normalizeDisplayText } from "./normalize-student-data.js";

export function normalizeUpperText(value) {
  if (typeof value !== "string") {
    return "";
  }
  return normalizeDisplayText(value).toUpperCase();
}

export function normalizeUniqueStringList(values) {
  if (!Array.isArray(values)) {
    return [];
  }

  const seen = new Set();
  const result = [];

  for (const value of values) {
    if (typeof value !== "string") {
      continue;
    }

    const normalized = normalizeDisplayText(value);
    if (!normalized) {
      continue;
    }

    const key = normalized.toLowerCase();
    if (seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(normalized);
  }

  return result;
}
