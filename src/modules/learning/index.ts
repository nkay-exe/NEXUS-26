// Public interface of the learning module (server side).
export { getAdminCourse, getAdminQuiz, getCourse, getLabStats, getLesson, listCourses } from "./data";
export type { AdminCourse, AdminQuiz, CourseOutline, CourseSummary, LabStats, LessonDetail, QuizResult } from "./data";
export { AVAILABLE_COURSES } from "./content";
