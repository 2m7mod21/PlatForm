import MyCoursesPageClient from "@/components/course/MyCoursesPageClient";
import { createClient } from "@/lib/supabase/server";
import type { EnrolledCourse, MyCoursesCachePayload } from "@/lib/student-course-types";

type ProgressRow = {
  course_id: string;
  completed_contents: number | null;
  total_contents: number | null;
};

type EnrollmentRow = Omit<EnrolledCourse, "completed_contents" | "total_contents">;

async function getInitialMyCoursesData(): Promise<MyCoursesCachePayload | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const [enrollmentsResult, progressResult] = await Promise.all([
    supabase
      .from("enrollments")
      .select(`
        course_id,
        progress_percent,
        enrolled_at,
        completed_at,
        course:courses(
          id,
          title,
          grade_level,
          thumbnail_url
        )
      `)
      .eq("student_id", user.id)
      .order("enrolled_at", { ascending: false }),
    supabase
      .from("student_course_progress")
      .select("course_id, completed_contents, total_contents")
      .eq("student_id", user.id),
  ]);

  const progressMap = new Map<string, { completed: number; total: number }>();
  ((progressResult.data as ProgressRow[] | null) || []).forEach((progressRow) => {
    progressMap.set(progressRow.course_id, {
      completed: progressRow.completed_contents || 0,
      total: progressRow.total_contents || 0,
    });
  });

  const courses: EnrolledCourse[] = ((enrollmentsResult.data as EnrollmentRow[] | null) || []).map((item) => {
    const stats = progressMap.get(item.course_id);
    const total = stats?.total || 0;
    const completed = stats?.completed || 0;
    const calculatedProgress = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      ...item,
      completed_contents: completed,
      total_contents: total,
      progress_percent: calculatedProgress,
    };
  });

  return { courses };
}

export default async function MyCoursesPage() {
  const initialData = await getInitialMyCoursesData();
  return <MyCoursesPageClient initialData={initialData} />;
}
