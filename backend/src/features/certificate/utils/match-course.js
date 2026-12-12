import { normalizeIdentityKey } from "./normalize-student-data.js";

export function findMatchingCourse(courses, normalizedCourseName) {
  if (!Array.isArray(courses) || !normalizedCourseName) {
    return null;
  }

  const targetKey = normalizeIdentityKey(normalizedCourseName);

  for (const course of courses) {
    if (!course || typeof course !== "object") {
      continue;
    }
    const candidateKey = normalizeIdentityKey(course.normalizedName || course.name || "");
    if (candidateKey && candidateKey === targetKey) {
      return {
        name: course.name,
        completedAt: course.completedAt ?? null,
      };
    }
  }

  return null;
}
