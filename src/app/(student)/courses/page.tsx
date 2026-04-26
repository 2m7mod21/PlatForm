import CoursesPageClient from "@/components/course/CoursesPageClient";
import { createClient } from "@/lib/supabase/server";
import type { CourseCard, CoursesCachePayload } from "@/lib/student-course-types";

type EnrollmentCountRow = {
  count: number | null;
};

type CourseRow = Omit<CourseCard, "enrolled_count"> & {
  enrollments?: EnrollmentCountRow[] | null;
};

async function getInitialCoursesData(): Promise<CoursesCachePayload> {
  const supabase = await createClient();
  const { data: courseRows } = await supabase
    .from("courses")
    .select(`
      id, title, thumbnail_url, price, rating_avg,
      created_at, total_duration_seconds, status, grade_level, description,
      enrollments:enrollments(count)
    `)
    .eq("status", "published")
    .order("created_at", { ascending: false });

  const courses = ((courseRows as CourseRow[] | null) || []).map((course) => ({
    ...course,
    enrolled_count: course.enrollments?.[0]?.count ?? 0,
  }));

  return { courses };
}

export default async function CoursesPage() {
  const initialData = await getInitialCoursesData();
  return <CoursesPageClient initialData={initialData} />;
}
