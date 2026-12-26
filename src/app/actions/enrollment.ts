"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { invalidateMyCoursesCache } from "@/app/actions/cache";

export async function enrollInFreeCourse(courseId: string) {
  const supabase = await createClient();
  
  // 1. Get current user
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { success: false, error: "يجب تسجيل الدخول أولاً" };
  }

  // 2. Verify course is actually free.
  // Enrollment writes go through the service-role client: RLS no longer
  // allows students to insert into enrollments directly (that allowed
  // free enrollment in paid courses), so this action is the only path
  // and it re-checks that the course price is really 0.
  const admin = createAdminClient();
  const { data: course, error: courseError } = await admin
    .from("courses")
    .select("price")
    .eq("id", courseId)
    .single();

  if (courseError || !course) {
    return { success: false, error: "الكورس غير موجود" };
  }

  if (course.price > 0) {
    return { success: false, error: "هذا الكورس غير مجاني، يرجى إتمام عملية الدفع" };
  }

  // 3. Check if already enrolled
  const { data: existing } = await admin
    .from("enrollments")
    .select("id")
    .eq("student_id", user.id)
    .eq("course_id", courseId)
    .maybeSingle();

  if (existing) {
    return { success: true, message: "أنت مسجل بالفعل في هذا الكورس" };
  }

  // 4. Enroll
  const { error: enrollError } = await admin
    .from("enrollments")
    .insert({
      student_id: user.id,
      course_id: courseId,
      enrolled_at: new Date().toISOString(),
      progress_percent: 0
    });

  if (enrollError) {
    console.error("Enrollment error:", enrollError);
    return { success: false, error: "فشل في عملية الالتحاق، يرجى المحاولة لاحقاً" };
  }

  revalidatePath(`/courses/${courseId}`);
  revalidatePath(`/courses/${courseId}/learn`);

  // Invalidate private My Courses cache for this student
  await invalidateMyCoursesCache(user.id);
  
  return { success: true };
}
