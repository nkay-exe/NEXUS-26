// Public interface of the learning module (server side).
export { getAdminCourse, getAdminQuiz, getCourse, getLabStats, getLesson, getMyActivity, listCourses } from "./data";
export type { Activity, AdminCourse, AdminQuiz, CourseOutline, CourseSummary, LabStats, LessonDetail, QuizResult } from "./data";
export { AVAILABLE_COURSES } from "./content";
