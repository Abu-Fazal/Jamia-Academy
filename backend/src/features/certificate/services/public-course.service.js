import { connectToDatabase } from "../../../config/database.js";
import { createCourseRepository } from "../repositories/course.repository.js";
import { toServiceError } from "./service-error.utils.js";

const PUBLIC_COURSE_ERROR_OPTIONS = Object.freeze({
  unavailableMessage: "Unable to load courses right now. Please try again later.",
});

function toPublicCourse(course) {
  return {
    name: course.name,
    displayName: course.displayName || course.name,
  };
}

export function createPublicCourseService({
  courseRepository = createCourseRepository(),
  connectDb = connectToDatabase,
} = {}) {
  return {
    async listPublicCourses() {
      try {
        await connectDb();
        const courses = await courseRepository.findAll();
        return (Array.isArray(courses) ? courses : [])
          .filter((course) => course && typeof course.name === "string" && course.name.trim())
          .map(toPublicCourse);
      } catch (error) {
        throw toServiceError(error, PUBLIC_COURSE_ERROR_OPTIONS);
      }
    },
  };
}
