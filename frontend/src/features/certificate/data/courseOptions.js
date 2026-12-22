// ---------------- COURSE OPTIONS ----------------
// Values cover the uppercase legacy `students.COURSE` names, active course
// master names, and issued certificate course snapshot names, so every
// dropdown choice can match a verifiable certificate.
const COURSE_NAMES = [
  "ADIPLOMA IN FINANCIAL ACCOUNTING",
  "ADVANCED COMPUTER CONCEPTS",
  "ADVANCED DIPLOMA IN FINANCIAL ACCOUNTING",
  "ADVANCED EXCEL & DATA ANALYSIS",
  "BASIC COMPUTER CONCEPTS",
  "C & C++",
  "CERTIFICATE COURSE IN TALLY PRIME",
  "CERTIFICATE IN AUTOCAD 2D 3D",
  "CERTIFICATE IN COMPUTER CONCEPTS",
  "CERTIFICATE IN GRAPHICS DESIGN",
  "CERTIFICATE IN MS OFFICE",
  "CERTIFICATE IN MS OFFICE AI",
  "CERTIFICATE IN PYTHON",
  "CERTIFICATE IN SQL",
  "CERTIFICATE IN WEB DEVELOPMENT",
  "DATA SCIENCE",
  "DESKTOP PUBLISHING & GRAPHIC DESIGN",
  "DIGITAL MARKETING",
  "DIPLOMA IN COMPUTER APPLICATIONS",
  "DIPLOMA IN DATA ANALYSTICS",
  "DIPLOMA IN FINANCIAL ACCOUNTING",
  "DIPLOMA IN GRAPHIC DESIGN WITH AIS",
  "DIPLOMA IN INTERION DESIGN",
  "ENGLISH & HINDI TYPING",
  "FULL STACK WEB DEVELOPMENT",
  "JAVA",
  "MAX",
  "ML",
  "MS EXCEL ADVANCED",
  "POWER BI",
  "PYTHON PROGRAMMING FOUNDATION",
  "REVIT & AUTOCAD",
  "SKETCHUP",
  "TALLY PRIME WITH GST",
  "TYPING",
  "VIDEO EDITING",
  "WEB DESIGNING WITH HTML & CSS",
  "WORDPRESS",
];

export const courseOptions = COURSE_NAMES.map((name) => ({
  value: name,
  label: name,
}));

export function mergeCourseOptions(dynamicCourses = [], fallbackOptions = courseOptions) {
  const seen = new Set();
  const merged = [];

  for (const course of Array.isArray(dynamicCourses) ? dynamicCourses : []) {
    const value =
      typeof course?.name === "string"
        ? course.name.trim()
        : typeof course === "string"
          ? course.trim()
          : "";
    if (!value) {
      continue;
    }

    const key = value.toLowerCase();
    if (seen.has(key)) {
      continue;
    }

    const label =
      typeof course?.displayName === "string" && course.displayName.trim()
        ? course.displayName.trim()
        : value;
    seen.add(key);
    merged.push({ value, label });
  }

  for (const option of Array.isArray(fallbackOptions) ? fallbackOptions : []) {
    const value = typeof option?.value === "string" ? option.value : "";
    if (!value) {
      continue;
    }
    const key = value.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    merged.push({
      value,
      label: option.label || value,
    });
  }

  return merged;
}
