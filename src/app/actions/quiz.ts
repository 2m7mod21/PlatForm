"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { invalidateQuizzesCache } from "@/app/actions/quizzes-data";
import { invalidateExamResultsCache } from "@/app/actions/exam-results";
import { invalidateProgressCache } from "@/app/actions/progress";

// ─── Types ─────────────────────────────────────────────────────────────────

export type QuestionType = "mcq" | "true_false" | "essay";

export interface QuestionResult {
  is_correct: boolean | null;        // null = essay (pending grading)
  earned_points: number;
  student_answer_display: string;
  correct_answer_display: string;
  time_spent?: number; // seconds
}

export interface SubmitResult {
  success: boolean;
  alreadyCompleted?: boolean;
  attemptId?: string;
  earnedScore: number;
  maxScore: number;
  percentage: number;
  questionResults: Record<string, QuestionResult>;
  error?: string;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Resolve a stored answer value to human-readable display text.
 * MCQ answers are stored as the option TEXT itself (not index).
 */
function resolveDisplayText(
  storedValue: string | undefined | null,
  questionType: QuestionType,
): string {
  if (storedValue === undefined || storedValue === null || storedValue === "") {
    return "لم تتم الإجابة";
  }
  const val = String(storedValue).trim();
  if (questionType === "true_false") {
    if (val === "true") return "صحيح";
    if (val === "false") return "خطأ";
    return val;
  }
  return val; // For MCQ and essay, the stored value IS the display text
}

/**
 * Grade a single question. Returns whether it's correct and points earned.
 * - MCQ: direct text comparison (both stored as option text)
 * - True/False: "true"/"false" string comparison
 * - Essay: always pending (null)
 */
function gradeQuestion(
  questionType: QuestionType,
  studentAnswer: string | undefined | null,
  correctAnswer: string | undefined | null,
  points: number,
): { is_correct: boolean | null; earned_points: number } {
  if (questionType === "essay") {
    return { is_correct: null, earned_points: 0 };
  }

  if (!studentAnswer || !correctAnswer) {
    return { is_correct: false, earned_points: 0 };
  }

  const student = String(studentAnswer).trim().toLowerCase();
  const correct = String(correctAnswer).trim().toLowerCase();

  // Normalize Arabic diacritics / letter variants for comparison
  const normalize = (s: string) =>
    s
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي");

  const isCorrect = normalize(student) === normalize(correct);
  return {
    is_correct: isCorrect,
    earned_points: isCorrect ? points : 0,
  };
}

// ─── Actions ────────────────────────────────────────────────────────────────

/**
 * Submit a quiz. Enforces single attempt at server level.
 * MCQ answers are submitted and stored as the OPTION TEXT (not index).
 */
export async function submitExamAction(
  quizId: string,
  answers: Record<string, string>,
  timeMetrics?: {
    total_time_seconds: number;
    time_per_question: Record<string, number>;
  },
): Promise<SubmitResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "يجب تسجيل الدخول أولاً",
      earnedScore: 0,
      maxScore: 0,
      percentage: 0,
      questionResults: {},
    };
  }

  const admin = createAdminClient();

  // ── 0. Access check: quiz must be published, match the student's grade,
  // and (when tied to a course) the student must be enrolled. Without this
  // any student could submit paid-course quizzes and receive the correct
  // answers in the result payload.
  const { data: quizMeta } = await admin
    .from("quizzes")
    .select("id, status, course_id, grade_level, show_answers")
    .eq("id", quizId)
    .maybeSingle();
  const deny = (error: string) => ({
    success: false, error, earnedScore: 0, maxScore: 0, percentage: 0, questionResults: {},
  });
  if (!quizMeta || quizMeta.status !== "published") {
    return deny("هذا الاختبار غير متاح");
  }
  const { data: studentProfile } = await admin
    .from("profiles")
    .select("role, grade_level")
    .eq("id", user.id)
    .maybeSingle();
  const isAdminUser = !!studentProfile && ["admin", "super_admin"].includes(studentProfile.role);
  if (!isAdminUser) {
    if (quizMeta.grade_level && studentProfile?.grade_level !== quizMeta.grade_level) {
      return deny("هذا الاختبار غير مخصص لصفك الدراسي");
    }
    // Course-bound quiz (directly or via lesson contents): require enrollment,
    // unless the linked content is a free preview.
    let courseIds: string[] = quizMeta.course_id ? [quizMeta.course_id] : [];
    let freePreview = false;
    const { data: linkedContents } = await admin
      .from("lesson_contents")
      .select("is_free_preview, lessons!inner(course_id)")
      .eq("quiz_id", quizId);
    for (const c of linkedContents || []) {
      const cid = (c as any).lessons?.course_id;
      if (cid) courseIds.push(cid);
      if ((c as any).is_free_preview) freePreview = true;
    }
    courseIds = Array.from(new Set(courseIds));
    if (courseIds.length > 0 && !freePreview) {
      const { data: enrollment } = await admin
        .from("enrollments")
        .select("id")
        .eq("student_id", user.id)
        .in("course_id", courseIds)
        .maybeSingle();
      if (!enrollment) return deny("يجب الاشتراك في الكورس أولاً لدخول هذا الاختبار");
    }
  }
  const showAnswers = quizMeta.show_answers ?? false;

  // ── 1. Check for existing attempt ──────────────────────────────────────
  const { data: existingAttempt } = await admin
    .from("quiz_attempts")
    .select("id, total_score, max_score, question_results")
    .eq("quiz_id", quizId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (existingAttempt) {
    const maxScore = existingAttempt.max_score || 1;
    const earned = existingAttempt.total_score || 0;
    return {
      success: true,
      alreadyCompleted: true,
      attemptId: existingAttempt.id,
      earnedScore: earned,
      maxScore,
      percentage: Math.round((earned / maxScore) * 100),
      questionResults: existingAttempt.question_results || {},
    };
  }

  // ── 2. Fetch questions (admin bypasses RLS) ─────────────────────────────
  const { data: questions, error: qError } = await admin
    .from("questions")
    .select("id, type, prompt_ar, correct_answer, points, options, order_index")
    .eq("quiz_id", quizId)
    .order("order_index", { ascending: true });

  if (qError || !questions || questions.length === 0) {
    return {
      success: false,
      error: "تعذّر تحميل أسئلة الاختبار",
      earnedScore: 0,
      maxScore: 0,
      percentage: 0,
      questionResults: {},
    };
  }

  // ── 3. Grade every question ─────────────────────────────────────────────
  let earnedScore = 0;
  const maxScore = questions.reduce((sum, q) => sum + (q.points || 1), 0);
  const questionResults: Record<string, QuestionResult> = {};

  for (const q of questions) {
    const studentAns = answers[q.id];
    const { is_correct, earned_points } = gradeQuestion(
      q.type as QuestionType,
      studentAns,
      q.correct_answer,
      q.points || 1,
    );

    earnedScore += earned_points;

    questionResults[q.id] = {
      is_correct,
      earned_points,
      student_answer_display: resolveDisplayText(studentAns, q.type as QuestionType),
      correct_answer_display: showAnswers ? resolveDisplayText(q.correct_answer, q.type as QuestionType) : "",
      time_spent: timeMetrics?.time_per_question?.[q.id] || 0,
    };
  }

  const percentage = maxScore > 0 ? Math.round((earnedScore / maxScore) * 100) : 0;

  // ── 4. Persist attempt ──────────────────────────────────────────────────
  const { data: attempt, error: insertError } = await admin
    .from("quiz_attempts")
    .insert({
      quiz_id: quizId,
      student_id: user.id,
      answers,                       // raw submitted answers
      question_results: questionResults,
      total_score: earnedScore,
      max_score: maxScore,
      percentage,
      status: "submitted",
      submitted_at: new Date().toISOString(),
      total_time_seconds: timeMetrics?.total_time_seconds || 0,
    })
    .select("id")
    .single();

  if (insertError) {
    console.error("[EXAM] Insert error:", insertError);
    return {
      success: false,
      error: "حدث خطأ أثناء حفظ إجاباتك",
      earnedScore: 0,
      maxScore: 0,
      percentage: 0,
      questionResults: {},
    };
  }

  // ── 5. Update quiz max_score to stay current ────────────────────────────
  await admin
    .from("quizzes")
    .update({ max_score: maxScore })
    .eq("id", quizId);

  revalidatePath(`/exam-results`);
  revalidatePath(`/quizzes/${quizId}/results`);

  // ── 6. Fetch lesson_contents ONCE — used for both progress + cache invalidation ──
  let uniqueCourseIds: string[] = [];
  try {
    const { data: contents } = await admin
      .from('lesson_contents')
      .select('id, lesson_id, lessons!inner(course_id)')
      .eq('quiz_id', quizId);

    if (contents && contents.length > 0) {
      // Mark lesson progress for each linked content item
      await Promise.all(
        contents.map((content) =>
          admin
            .from('lesson_progress')
            .upsert(
              {
                student_id: user.id,
                lesson_id: content.lesson_id,
                content_id: content.id,
                completed_at: new Date().toISOString(),
              },
              { onConflict: 'student_id, content_id' }
            )
        )
      );

      const courseIds = contents
        .map((c: any) => c.lessons?.course_id)
        .filter(Boolean) as string[];
      uniqueCourseIds = Array.from(new Set(courseIds));

      uniqueCourseIds.forEach((courseId) =>
        revalidatePath(`/courses/${courseId}/learn`)
      );
    }
  } catch (err) {
    console.error("[EXAM] Progress update error:", err);
  }

  // ── 7. Invalidate caches in parallel ────────────────────────────────────
  try {
    const { invalidateCourseLearnCache } = await import("./course-learn");
    await Promise.all([
      invalidateQuizzesCache(user.id),
      invalidateExamResultsCache(user.id),
      invalidateProgressCache(user.id),
      ...uniqueCourseIds.map((cid) => invalidateCourseLearnCache(user.id, cid)),
    ]);
  } catch (err) {
    console.error("[EXAM] Cache invalidation error:", err);
  }

  return {
    success: true,
    attemptId: attempt.id,
    earnedScore: earnedScore,
    maxScore: maxScore,
    percentage,
    questionResults,
  };
}

/**
 * Check if the current student has already submitted this quiz.
 * Returns the attempt summary if found.
 */
export async function checkExamAttempt(quizId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { completed: false };

  const admin = createAdminClient();
  const { data: attempt } = await admin
    .from("quiz_attempts")
    .select("id, total_score, max_score, percentage, submitted_at, question_results, status")
    .eq("quiz_id", quizId)
    .eq("student_id", user.id)
    .order("submitted_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!attempt) return { completed: false };

  return {
    completed: true,
    attempt: {
      id: attempt.id,
      total_score: attempt.total_score || 0,
      max_score: attempt.max_score || 0,
      percentage: attempt.percentage || 0,
      submitted_at: attempt.submitted_at,
      question_results: attempt.question_results || {},
      status: attempt.status,
    },
  };
}

/**
 * Get detailed attempt results for results page.
 */
export async function getExamResults(quizId: string, attemptId?: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const admin = createAdminClient();

  // Fetch quiz metadata
  const { data: quiz } = await admin
    .from("quizzes")
    .select("id, title_ar, title, max_score, passing_score, duration_minutes, show_answers")
    .eq("id", quizId)
    .maybeSingle();

  // Fetch attempt
  let attemptQuery = admin
    .from("quiz_attempts")
    .select("id, total_score, max_score, percentage, submitted_at, question_results, answers, status, total_time_seconds")
    .eq("quiz_id", quizId)
    .eq("student_id", user.id);

  if (attemptId) {
    attemptQuery = attemptQuery.eq("id", attemptId);
  } else {
    attemptQuery = attemptQuery
      .order("submitted_at", { ascending: false })
      .limit(1);
  }

  const { data: attempt } = attemptId
    ? await attemptQuery.single()
    : await attemptQuery.maybeSingle();

  if (!attempt) return null;

  // Fetch questions for display
  const { data: questions } = await admin
    .from("questions")
    .select("id, prompt_ar, type, options, correct_answer, points, image_url, order_index")
    .eq("quiz_id", quizId)
    .order("order_index", { ascending: true });

  const passingScore = quiz?.passing_score || 50;
  const percentage = attempt.percentage || 0;
  const isPassing = percentage >= passingScore;

  return {
    quiz: {
      id: quiz?.id || quizId,
      title: quiz?.title_ar || quiz?.title || "الاختبار",
      max_score: attempt.max_score || quiz?.max_score || 0,
      passing_score: passingScore,
      show_answers: quiz?.show_answers ?? false,
    },
    attempt: {
      id: attempt.id,
      total_score: attempt.total_score || 0,
      max_score: attempt.max_score || 0,
      percentage,
      is_passing: isPassing,
      submitted_at: attempt.submitted_at,
      status: attempt.status,
      total_time_seconds: (attempt as any).total_time_seconds || 0,
      question_results: (attempt.question_results || {}) as Record<string, QuestionResult>,
    },
    questions: (questions || []).map((q) => ({
      id: q.id,
      prompt_ar: q.prompt_ar,
      type: q.type as QuestionType,
      options: Array.isArray(q.options) ? q.options : [],
      correct_answer: (quiz?.show_answers ?? false) ? q.correct_answer : null,
      points: q.points || 1,
      image_url: q.image_url || null,
    })),
  };
}

/**
 * Grade an essay question (admin only). Updates the attempt's question_results
 * and recalculates the total score.
 */
export async function gradeEssayQuestion(
  attemptId: string,
  questionId: string,
  earnedPoints: number,
  feedback?: string,
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const admin = createAdminClient();

  // Verify admin role
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || !["admin", "super_admin"].includes(profile.role)) {
    throw new Error("Admin access required");
  }

  // Fetch current attempt
  const { data: attempt, error } = await admin
    .from("quiz_attempts")
    .select("question_results, total_score, max_score, quiz_id")
    .eq("id", attemptId)
    .single();

  if (error || !attempt) throw new Error("Attempt not found");

  // Update question result
  const updatedResults: Record<string, QuestionResult> = {
    ...(attempt.question_results || {}),
    [questionId]: {
      ...(attempt.question_results?.[questionId] || {}),
      is_correct: earnedPoints > 0,
      earned_points: earnedPoints,
      feedback,
    } as QuestionResult,
  };

  // Recalculate total score
  const newTotal = Object.values(updatedResults).reduce(
    (sum, r) => sum + (r.earned_points || 0),
    0,
  );
  const maxScore = attempt.max_score || 1;
  const newPercentage = Math.round((newTotal / maxScore) * 100);

  await admin
    .from("quiz_attempts")
    .update({
      question_results: updatedResults,
      total_score: newTotal,
      percentage: newPercentage,
      status: "graded",
    })
    .eq("id", attemptId);

  revalidatePath(`/quizzes/${attempt.quiz_id}/results`);
  revalidatePath(`/admin/grading`);

  return { success: true, newTotal, newPercentage };
}

/**
 * Fetch all essay attempts pending grading (admin).
 */
export async function getPendingEssayGrading() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const admin = createAdminClient();

  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!profile || !["admin", "super_admin"].includes(profile.role)) {
    throw new Error("Admin access required");
  }

  const { data: attempts } = await admin
    .from("quiz_attempts")
    .select(`
      id,
      student_id,
      quiz_id,
      total_score,
      max_score,
      percentage,
      submitted_at,
      question_results,
      answers,
      status,
      quizzes ( title_ar, title ),
      profiles!student_id ( full_name )
    `)
    .eq("status", "submitted")
    .order("submitted_at", { ascending: false });

  // Only return attempts that have at least one essay question pending (is_correct === null)
  const pending = (attempts || []).filter((a) => {
    const results = a.question_results as Record<string, QuestionResult> | null;
    if (!results) return false;
    return Object.values(results).some((r) => r.is_correct === null);
  });

  return pending;
}
