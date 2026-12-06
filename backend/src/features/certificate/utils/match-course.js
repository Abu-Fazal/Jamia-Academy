import { normalizeText } from "./normalize-student-data.js";

export function findMatchingCourse(courses, normalizedCourseName) {
  if (!Array.isArray(courses) || !normalizedCourseName) {
    return null;
  }

  for (const course of courses) {
    if (!course || typeof course !== "object") {
      continue;
    }
    const candidateName = normalizeText(course.normalizedName || course.name || "");
    if (candidateName && candidateName === normalizedCourseName) {
      return {
        name: course.name,
        completedAt: course.completedAt ?? null,
      };
    }
  }

  return null;
}
