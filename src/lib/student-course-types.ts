export type CourseCard = {
  id: string;
  title: string;
  thumbnail_url: string | null;
  price: number;
  rating_avg: number | null;
  created_at: string;
  total_duration_seconds: number | null;
  status: string;
  grade_level: string;
  description: string | null;
  enrolled_count: number;
};

export type CoursesCachePayload = {
  courses: CourseCard[];
  fetchedAt: number;
};

export type CourseSummary = {
  id: string;
  title: string;
  thumbnail_url: string;
  grade_level: string;
};

export type EnrolledCourse = {
  course_id: string;
  progress_percent?: number;
  enrolled_at: string;
  completed_at: string | null;
  course: CourseSummary;
  completed_contents?: number;
  total_contents?: number;
};

export type MyCoursesCachePayload = {
  courses: EnrolledCourse[];
  fetchedAt: number;
};
