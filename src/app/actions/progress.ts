"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

/**
 * Marks a specific content item (video, pdf, or quiz) as completed for the student.
 * This directly feeds into the 'student_course_progress' view used by the dashboard.
 */
export async function markContentAsCompleted(courseId: string, lessonId: string, contentId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) return { success: false, error: "Unauthorized" };

  try {
    // 1. Insert or ignore if already exists
    const { error } = await supabase
      .from('lesson_progress')
      .upsert({
        student_id: user.id,
        lesson_id: lessonId,
        content_id: contentId,
        completed_at: new Date().toISOString()
      }, { onConflict: 'student_id, content_id' });

    if (error) throw error;

    // 2. Fetch new progress stats - using a direct query if possible, or the view
    const { data: counts } = await supabase
        .from('student_course_progress')
        .select('completed_contents, total_contents')
        .eq('student_id', user.id)
        .eq('course_id', courseId)
        .single();
    
    if (counts && counts.total_contents > 0) {
        const percent = Math.min(100, Math.round((counts.completed_contents / counts.total_contents) * 100));
        await supabase
            .from('enrollments')
            .update({ 
                progress_percent: percent,
                last_accessed_at: new Date().toISOString()
            })
            .eq('student_id', user.id)
            .eq('course_id', courseId);
    }

    revalidatePath('/dashboard');
    revalidatePath('/progress');
    revalidatePath(`/courses/${courseId}/learn`);
    
    return { success: true };
  } catch (err) {
    console.error("[PROGRESS] Error marking content as completed:", err);
    return { success: false, error: "Failed to update progress" };
  }
}
