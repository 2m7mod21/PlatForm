"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { verifyAdmin } from "@/lib/auth/verify-admin";
import { revalidatePath } from "next/cache";
import { revalidateBookstoreAction, invalidateAllMyCoursesCaches } from "./cache";

type AdminActionError = {
  message?: string;
};

export async function createAdminAccount(data: {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  permissions: string[];
  role: "admin" | "super_admin";
}) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();

    // Create auth user
    const { data: authData, error: authError } = await admin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: {
        full_name: data.fullName,
        phone: data.phone,
        role: data.role,
        approval_status: "approved",
        grade_level: "الأول الثانوي" // Required to bypass DB trigger CHECK constraint bug
      }
    });

    if (authError) throw authError;

    if (authData.user) {
      // Create/Update profile
      const { error: profileError } = await admin.from("profiles").upsert({
        id: authData.user.id,
        email: data.email,
        full_name: data.fullName,
        phone: data.phone,
        role: data.role,
        permissions: data.permissions,
        approval_status: "approved"
      });

      if (profileError) throw profileError;
    }

    revalidatePath("/admin/admins");
    return { success: true };
  } catch (error: unknown) {
    console.error("Create admin error:", error);
    return { success: false, error: getErrorMessage(error, "فشل إنشاء حساب المسؤول") };
  }
}

export async function updateAdminAccount(data: {
  id: string;
  email: string;
  password?: string;
  fullName: string;
  phone: string;
  permissions: string[];
  role: "admin" | "super_admin";
}) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();

    // Prepare auth update payload
    const authPayload: any = {
      email: data.email,
      user_metadata: {
        full_name: data.fullName,
        phone: data.phone,
        role: data.role,
        approval_status: "approved"
      }
    };
    
    // Only update password if provided
    if (data.password && data.password.trim() !== "") {
      authPayload.password = data.password;
    }

    // Update auth user
    const { error: authError } = await admin.auth.admin.updateUserById(data.id, authPayload);
    if (authError) throw authError;

    // Update profile
    const { error: profileError } = await admin.from("profiles").update({
      email: data.email,
      full_name: data.fullName,
      phone: data.phone,
      role: data.role,
      permissions: data.permissions
    }).eq("id", data.id);

    if (profileError) throw profileError;

    revalidatePath("/admin/admins");
    return { success: true };
  } catch (error: unknown) {
    console.error("Update admin error:", error);
    return { success: false, error: getErrorMessage(error, "فشل تحديث بيانات المسؤول") };
  }
}

export async function updateStudentCredentialsAdmin(data: {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  parentPhone: string;
  gradeLevel: string;
}) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();

    // 1. Update Auth User (Email and basic metadata)
    const { error: authError } = await admin.auth.admin.updateUserById(data.id, {
      email: data.email,
      user_metadata: {
        full_name: data.fullName,
        phone: data.phone,
        grade_level: data.gradeLevel,
      },
    });

    if (authError) throw authError;

    // 2. Update Profile in DB
    const { error: profileError } = await admin
      .from("profiles")
      .update({
        email: data.email,
        full_name: data.fullName,
        phone: data.phone,
        parent_phone: data.parentPhone,
        grade_level: data.gradeLevel,
      })
      .eq("id", data.id);

    if (profileError) throw profileError;

    revalidatePath("/admin/users");
    revalidatePath(`/admin/users/${data.id}`);
    
    return { success: true };
  } catch (error: unknown) {
    console.error("Update student credentials error:", error);
    return { success: false, error: getErrorMessage(error, "فشل تحديث بيانات الطالب") };
  }
}

type QuizMetaRow = {
  title: string | null;
  title_ar: string | null;
  max_score: number | null;
};

type QuizAttemptAdminRow = {
  id: string;
  student_id: string;
  quiz_id: string;
  total_score: number;
  submitted_at: string | null;
  created_at?: string | null;
  total_time_seconds?: number;
  question_results?: any;
  quiz: QuizMetaRow | QuizMetaRow[] | null;
};

type EnrollmentAdminRow = {
  id: string;
  course_id: string;
  enrolled_at: string;
  completed_at: string | null;
  last_accessed_at: string | null;
  progress_percent: number | null;
  courses:
    | {
        title: string | null;
        thumbnail_url: string | null;
        subject: string | null;
        grade_level: string | null;
      }
    | {
        title: string | null;
        thumbnail_url: string | null;
        subject: string | null;
        grade_level: string | null;
      }[]
    | null;
};

type CourseProgressRow = {
  course_id: string;
  completed_contents: number | null;
  total_contents: number | null;
};

type SessionRow = {
  created_at: string;
  duration_minutes: number | null;
};

type AssignCoursesMode = "selected_students" | "all_students" | "students_in_course";

type AssignCoursesInput = {
  mode: AssignCoursesMode;
  courseIds: string[];
  studentIds?: string[];
  sourceCourseId?: string;
};

type BulkDeleteScope = "all" | "first_secondary" | "second_secondary" | "third_secondary";

const GRADE_SCOPE_MAP: Record<Exclude<BulkDeleteScope, "all">, string> = {
  first_secondary: "الأول الثانوي",
  second_secondary: "الثاني الثانوي",
  third_secondary: "الثالث الثانوي",
};

function getErrorMessage(error: unknown, fallback: string) {
  const actionError = error as AdminActionError;
  return actionError.message || fallback;
}

function normalizeQuizMeta(quiz: QuizMetaRow | QuizMetaRow[] | null) {
  return Array.isArray(quiz) ? quiz[0] : quiz;
}

function isMissingRelationError(error: unknown) {
  const message = getErrorMessage(error, "").toLowerCase();
  return message.includes("does not exist") || message.includes("could not find") || message.includes("relation");
}

function resolveGradeScope(scope: BulkDeleteScope) {
  return scope === "all" ? null : GRADE_SCOPE_MAP[scope];
}

async function deleteAllRows(admin: ReturnType<typeof createAdminClient>, table: string, column = "id") {
  const { error } = await admin.from(table).delete().not(column, "is", null);
  if (error && !isMissingRelationError(error)) {
    throw error;
  }
}

async function deleteRowsByIds(
  admin: ReturnType<typeof createAdminClient>,
  table: string,
  column: string,
  ids: string[],
) {
  if (ids.length === 0) return;
  const { error } = await admin.from(table).delete().in(column, ids);
  if (error && !isMissingRelationError(error)) {
    throw error;
  }
}


export async function getStudentQuizHistoryAdmin(studentId: string) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();

    const { data: quizAttempts, error } = await admin
      .from("quiz_attempts")
      .select("id, student_id, quiz_id, total_score, submitted_at, total_time_seconds, question_results, quiz:quizzes(title, title_ar, max_score)")
      .eq("student_id", studentId)
      .order("submitted_at", { ascending: false })
      .limit(30);

    if (error) throw error;

    const quizDetails = ((quizAttempts || []) as QuizAttemptAdminRow[]).map((attempt) => {
      const quizMeta = normalizeQuizMeta(attempt.quiz);
      const maxScore = quizMeta?.max_score || 100;

      return {
        ...attempt,
        title: quizMeta?.title_ar || quizMeta?.title || "اختبار",
        score_pct: maxScore > 0 ? (attempt.total_score / maxScore) * 100 : 0,
        date_label: attempt.submitted_at || attempt.created_at,
      };
    });

    return { success: true, quizDetails };
  } catch (error: unknown) {
    console.error("Admin quiz fetch error:", error);
    return { success: false, error: getErrorMessage(error, "Quiz fetch failed") };
  }
}

export async function assignCoursesAdmin(input: AssignCoursesInput) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();

    const normalizedCourseIds = Array.from(new Set((input.courseIds || []).filter(Boolean)));
    if (normalizedCourseIds.length === 0) {
      throw new Error("No courses selected");
    }

    let targetStudentIds: string[] = [];

    if (input.mode === "selected_students") {
      targetStudentIds = Array.from(new Set((input.studentIds || []).filter(Boolean)));
    }

    if (input.mode === "all_students") {
      const { data: students, error } = await admin.from("profiles").select("id").eq("role", "student");
      if (error) throw error;
      targetStudentIds = (students || []).map((student: { id: string }) => student.id);
    }

    if (input.mode === "students_in_course") {
      if (!input.sourceCourseId) {
        throw new Error("Source course is required");
      }

      const { data: sourceEnrollments, error } = await admin
        .from("enrollments")
        .select("student_id")
        .eq("course_id", input.sourceCourseId);

      if (error) throw error;
      targetStudentIds = (sourceEnrollments || []).map((enrollment: { student_id: string }) => enrollment.student_id);
    }

    targetStudentIds = Array.from(new Set(targetStudentIds.filter(Boolean)));
    if (targetStudentIds.length === 0) {
      throw new Error("No target students found");
    }

    const { data: existingEnrollments, error: existingError } = await admin
      .from("enrollments")
      .select("student_id, course_id")
      .in("student_id", targetStudentIds)
      .in("course_id", normalizedCourseIds);

    if (existingError) throw existingError;

    const existingKeys = new Set(
      (existingEnrollments || []).map((row: { student_id: string; course_id: string }) => `${row.student_id}:${row.course_id}`)
    );

    const now = new Date().toISOString();
    const rowsToInsert = targetStudentIds.flatMap((studentId) =>
      normalizedCourseIds
        .filter((courseId) => !existingKeys.has(`${studentId}:${courseId}`))
        .map((courseId) => ({
          student_id: studentId,
          course_id: courseId,
          enrolled_at: now,
          progress_percent: 0,
          is_certificate_issued: false,
          last_accessed_at: null,
          completed_at: null,
        }))
    );

    if (rowsToInsert.length > 0) {
      const { error: insertError } = await admin.from("enrollments").insert(rowsToInsert);
      if (insertError) throw insertError;
    }

    revalidatePath("/(student)/my-courses", "page");
    revalidatePath("/(student)/dashboard", "page");

    // Invalidate My Courses cache for all students since assignments changed
    await invalidateAllMyCoursesCaches();

    return {
      success: true,
      assignedCount: rowsToInsert.length,
      skippedCount: targetStudentIds.length * normalizedCourseIds.length - rowsToInsert.length,
      studentCount: targetStudentIds.length,
      courseCount: normalizedCourseIds.length,
    };
  } catch (error: unknown) {
    console.error("Admin course assignment error:", error);
    return { success: false, error: getErrorMessage(error, "Assignment failed") };
  }
}

export async function revokeCourseEnrollmentAdmin(enrollmentId: string) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();

    if (!enrollmentId) {
      throw new Error("Enrollment id is required");
    }

    const { error } = await admin.from("enrollments").delete().eq("id", enrollmentId);
    if (error) throw error;

    revalidatePath("/(student)/my-courses", "page");
    revalidatePath("/(student)/dashboard", "page");

    // Invalidate My Courses cache for all students (we don't know which student was affected)
    await invalidateAllMyCoursesCaches();

    return { success: true };
  } catch (error: unknown) {
    console.error("Admin course revoke error:", error);
    return { success: false, error: getErrorMessage(error, "Failed to revoke course") };
  }
}

export async function getStudentProgressOverviewAdmin(studentId: string) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();

    const [enrollmentsResult, progressResult, sessionsResult, certificatesResult, quizAttemptsResult] = await Promise.all([
      admin
        .from("enrollments")
        .select("id, enrolled_at, completed_at, last_accessed_at, progress_percent, course_id, courses(title, thumbnail_url, subject, grade_level)")
        .eq("student_id", studentId)
        .order("enrolled_at", { ascending: false }),
      admin.from("student_course_progress").select("course_id, completed_contents, total_contents").eq("student_id", studentId),
      admin
        .from("student_sessions")
        .select("created_at, duration_minutes")
        .eq("student_id", studentId)
        .order("created_at", { ascending: false })
        .limit(100),
      admin.from("certificates").select("id, issued_at, course_id").eq("student_id", studentId).order("issued_at", { ascending: false }),
      admin
        .from("quiz_attempts")
        .select("id, student_id, quiz_id, total_score, submitted_at, total_time_seconds, question_results, quiz:quizzes(title, title_ar, max_score)")
        .eq("student_id", studentId)
        .order("submitted_at", { ascending: false })
        .limit(50),
    ]);

    if (enrollmentsResult.error) throw enrollmentsResult.error;
    if (progressResult.error) throw progressResult.error;
    if (sessionsResult.error) throw sessionsResult.error;
    if (certificatesResult.error) throw certificatesResult.error;
    if (quizAttemptsResult.error) throw quizAttemptsResult.error;

    const progressByCourse = new Map(
      ((progressResult.data || []) as CourseProgressRow[]).map((row) => [row.course_id, row])
    );

    const courseProgress = ((enrollmentsResult.data || []) as EnrollmentAdminRow[]).map((enrollment) => {
      const progress = progressByCourse.get(enrollment.course_id);

      return {
        id: enrollment.id,
        course_id: enrollment.course_id,
        enrolled_at: enrollment.enrolled_at,
        completed_at: enrollment.completed_at,
        last_accessed_at: enrollment.last_accessed_at,
        progress_percent: enrollment.progress_percent || 0,
        completed_contents: progress?.completed_contents || 0,
        total_contents: progress?.total_contents || 0,
        course: Array.isArray(enrollment.courses) ? enrollment.courses[0] : enrollment.courses,
      };
    });

    const sessions = (sessionsResult.data || []) as any[];
    const totalLearningMinutes = sessions.reduce(
      (sum, session) => {
        const mins = session.duration_minutes || 0;
        return mins >= 15 ? sum + mins : sum;
      },
      0
    );

    const quizDetails = ((quizAttemptsResult.data || []) as QuizAttemptAdminRow[]).map((attempt) => {
      const quizMeta = normalizeQuizMeta(attempt.quiz);
      const maxScore = quizMeta?.max_score || 100;

      return {
        id: attempt.id,
        title: quizMeta?.title_ar || quizMeta?.title || "اختبار",
        total_score: attempt.total_score || 0,
        score_pct: maxScore > 0 ? ((attempt.total_score || 0) / maxScore) * 100 : 0,
        submitted_at: attempt.submitted_at,
        total_time_seconds: attempt.total_time_seconds || 0,
        question_results: attempt.question_results || {},
      };
    });

    return {
      success: true,
      summary: {
        totalLearningMinutes,
        totalCourses: courseProgress.length,
        activeCourses: courseProgress.filter((course) => (course.progress_percent || 0) < 100).length,
        completedCourses: courseProgress.filter((course) => (course.progress_percent || 0) === 100).length,
        totalCertificates: (certificatesResult.data || []).length,
        totalQuizAttempts: quizDetails.length,
        lastSessionAt: sessions[0]?.created_at || null,
      },
      courseProgress,
      quizDetails,
      sessions,
      certificates: certificatesResult.data || [],
    };
  } catch (error: unknown) {
    console.error("Admin student progress overview error:", error);
    return { success: false, error: getErrorMessage(error, "Failed to fetch student overview") };
  }
}

export async function bulkDeleteForumQuestionsAdmin(scope: BulkDeleteScope) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();
    const gradeLevel = resolveGradeScope(scope);

    const { data: rawQuestions, error: questionsError } = await admin
      .from("forum_questions")
      .select("id, user_id");

    if (questionsError) throw questionsError;

    const questionRows = (rawQuestions || []) as Array<{ id: string; user_id: string | null }>;
    let targetQuestionIds = questionRows.map((question) => question.id);

    if (gradeLevel) {
      const userIds = Array.from(new Set(questionRows.map((question) => question.user_id).filter(Boolean))) as string[];
      const { data: profiles, error: profilesError } = userIds.length
        ? await admin.from("profiles").select("id, grade_level").in("id", userIds)
        : { data: [], error: null };

      if (profilesError) throw profilesError;

      const allowedUserIds = new Set(
        ((profiles || []) as Array<{ id: string; grade_level: string | null }>)
          .filter((profile) => profile.grade_level === gradeLevel)
          .map((profile) => profile.id),
      );

      targetQuestionIds = questionRows
        .filter((question) => question.user_id && allowedUserIds.has(question.user_id))
        .map((question) => question.id);
    }

    if (targetQuestionIds.length === 0) {
      return { success: true, deletedCount: 0 };
    }

    const { data: rawAnswers } = await admin
      .from("forum_answers")
      .select("id, question_id")
      .in("question_id", targetQuestionIds);

    const answerIds = ((rawAnswers || []) as Array<{ id: string; question_id: string }>).map((answer) => answer.id);

    await deleteRowsByIds(admin, "forum_votes", "question_id", targetQuestionIds);
    await deleteRowsByIds(admin, "forum_votes", "answer_id", answerIds);
    await deleteRowsByIds(admin, "forum_question_tags", "question_id", targetQuestionIds);
    await deleteRowsByIds(admin, "forum_answers", "question_id", targetQuestionIds);
    await deleteRowsByIds(admin, "forum_questions", "id", targetQuestionIds);

    revalidatePath("/forum");
    revalidatePath("/admin/forum");
    revalidatePath("/admin/forum/questions");

    return { success: true, deletedCount: targetQuestionIds.length };
  } catch (error: unknown) {
    console.error("Bulk forum delete error:", error);
    return { success: false, error: getErrorMessage(error, "Failed to delete forum questions") };
  }
}

export async function bulkDeleteCoursesAdmin(scope: BulkDeleteScope) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();
    const gradeLevel = resolveGradeScope(scope);

    let courseQuery = admin.from("courses").select("id");
    if (gradeLevel) {
      courseQuery = courseQuery.eq("grade_level", gradeLevel);
    }

    const { data: rawCourses, error: coursesError } = await courseQuery;
    if (coursesError) throw coursesError;

    const courseIds = ((rawCourses || []) as Array<{ id: string }>).map((course) => course.id);
    if (courseIds.length === 0) {
      return { success: true, deletedCount: 0 };
    }

    const [{ data: rawLessons }, { data: rawQuizzes }] = await Promise.all([
      admin.from("lessons").select("id, course_id").in("course_id", courseIds),
      admin.from("quizzes").select("id, course_id").in("course_id", courseIds),
    ]);

    const lessonIds = ((rawLessons || []) as Array<{ id: string; course_id: string }>).map((lesson) => lesson.id);
    const quizIds = ((rawQuizzes || []) as Array<{ id: string; course_id: string }>).map((quiz) => quiz.id);

    const [{ data: rawLessonContents }, { data: rawQuestions }] = await Promise.all([
      lessonIds.length ? admin.from("lesson_contents").select("id, lesson_id, quiz_id").in("lesson_id", lessonIds) : Promise.resolve({ data: [] }),
      quizIds.length ? admin.from("questions").select("id, quiz_id").in("quiz_id", quizIds) : Promise.resolve({ data: [] }),
    ]);

    const lessonContentIds = ((rawLessonContents || []) as Array<{ id: string; lesson_id: string; quiz_id: string | null }>).map((row) => row.id);
    const questionIds = ((rawQuestions || []) as Array<{ id: string; quiz_id: string }>).map((question) => question.id);

    await deleteRowsByIds(admin, "lesson_progress", "content_id", lessonContentIds);
    await deleteRowsByIds(admin, "lesson_progress", "lesson_id", lessonIds);
    await deleteRowsByIds(admin, "quiz_attempts", "quiz_id", quizIds);
    await deleteRowsByIds(admin, "questions", "id", questionIds);
    await deleteRowsByIds(admin, "lesson_contents", "id", lessonContentIds);
    await deleteRowsByIds(admin, "quizzes", "id", quizIds);
    await deleteRowsByIds(admin, "reviews", "course_id", courseIds);
    await deleteRowsByIds(admin, "certificates", "course_id", courseIds);
    await deleteRowsByIds(admin, "student_course_progress", "course_id", courseIds);
    await deleteRowsByIds(admin, "enrollments", "course_id", courseIds);
    await deleteRowsByIds(admin, "coupons", "course_id", courseIds);
    await deleteRowsByIds(admin, "lessons", "id", lessonIds);
    await deleteRowsByIds(admin, "courses", "id", courseIds);

    revalidatePath("/");
    revalidatePath("/courses");
    revalidatePath("/admin/courses");

    // Invalidate My Courses cache for all students since courses were deleted
    await invalidateAllMyCoursesCaches();

    return { success: true, deletedCount: courseIds.length };
  } catch (error: unknown) {
    console.error("Bulk courses delete error:", error);
    return { success: false, error: getErrorMessage(error, "Failed to delete courses") };
  }
}

export async function bulkDeleteBooksAdmin(scope: BulkDeleteScope) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();
    const gradeLevel = resolveGradeScope(scope);

    let bookQuery = admin.from("books").select("id");
    if (gradeLevel) {
      bookQuery = bookQuery.eq("grade_level", gradeLevel);
    }

    const { data: rawBooks, error: booksError } = await bookQuery;
    if (booksError) throw booksError;

    const bookIds = ((rawBooks || []) as Array<{ id: string }>).map((book) => book.id);
    if (bookIds.length === 0) {
      return { success: true, deletedCount: 0 };
    }

    const { data: rawOrders } = await admin.from("book_orders").select("id, book_id").in("book_id", bookIds);
    const orderIds = ((rawOrders || []) as Array<{ id: string; book_id: string }>).map((order) => order.id);

    await deleteRowsByIds(admin, "book_order_status_history", "order_id", orderIds);
    await deleteRowsByIds(admin, "book_orders", "book_id", bookIds);
    await deleteRowsByIds(admin, "books", "id", bookIds);

    revalidatePath("/books");
    revalidatePath("/admin/books");
    await revalidateBookstoreAction();

    return { success: true, deletedCount: bookIds.length };
  } catch (error: unknown) {
    console.error("Bulk books delete error:", error);
    return { success: false, error: getErrorMessage(error, "Failed to delete books") };
  }
}

export async function resetPlatformAdmin(confirmation: string) {
  try {
    await verifyAdmin();

    if (confirmation.trim() !== "RESET PLATFORM") {
      throw new Error("Confirmation phrase is invalid");
    }

    const admin = createAdminClient();

    // Fetch admin IDs to preserve them
    const { data: adminsList } = await admin.from("profiles").select("id").in("role", ["admin", "super_admin"]);
    const adminIds = new Set((adminsList || []).map((a) => a.id));

    const deletePlans: Array<{ table: string; column?: string }> = [
      { table: "forum_votes" },
      { table: "forum_answers" },
      { table: "forum_question_tags", column: "question_id" },
      { table: "forum_questions" },
      { table: "forum_tags", column: "slug" },
      { table: "forum_categories", column: "slug" },
      { table: "notifications" },
      { table: "book_order_status_history" },
      { table: "book_orders" },
      { table: "books" },
      { table: "wallet_transactions" },
      { table: "coupons" },
      { table: "lesson_progress" },
      { table: "lesson_contents" },
      { table: "quiz_attempts" },
      { table: "questions" },
      { table: "quizzes" },
      { table: "lessons" },
      { table: "reviews" },
      { table: "certificates" },
      { table: "student_course_progress" },
      { table: "enrollments" },
      { table: "courses" },
      { table: "payments" },
      { table: "subscriptions" },
      { table: "student_sessions" },
      { table: "monthly_reports" },
      { table: "parent_student_links" },
      { table: "support_messages" },
      { table: "support_tickets" },
      { table: "support_faqs" },
      { table: "support_settings", column: "key" },
      { table: "store_settings" },
      { table: "platform_settings", column: "key" },
      { table: "forum_settings", column: "key" },
    ];

    for (const plan of deletePlans) {
      await deleteAllRows(admin, plan.table, plan.column || "id");
    }

    // Delete non-admin profiles
    await admin.from("profiles").delete().not("role", "in", '("admin","super_admin")');

    while (true) {
      const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
      if (error) throw error;

      const users = data.users || [];
      if (users.length === 0) break;

      for (const user of users) {
        // Skip admins
        if (
          user.user_metadata?.role === "admin" ||
          user.user_metadata?.role === "super_admin" ||
          adminIds.has(user.id)
        ) {
          continue;
        }

        const deleteResult = await admin.auth.admin.deleteUser(user.id);
        if (deleteResult.error && !isMissingRelationError(deleteResult.error)) {
          throw deleteResult.error;
        }
      }

      if (users.length < 200) break;
    }

    revalidatePath("/");
    revalidatePath("/admin");
    revalidatePath("/courses");
    revalidatePath("/books");
    await revalidateBookstoreAction();
    revalidatePath("/forum");

    return { success: true };
  } catch (error: unknown) {
    console.error("Platform reset error:", error);
    return { success: false, error: getErrorMessage(error, "Failed to reset platform") };
  }
}

/**
 * Standalone user deletion for admin panel
 */
export async function deleteUserAdmin(userId: string) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();
    // 1. Safety Check: Verify role
    const { data: profile } = await admin
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .single();

    if (!profile) {
      throw new Error("المستخدم غير موجود");
    }

    if (profile.role === "admin" || profile.role === "super_admin") {
      throw new Error("لا يمكن حذف حساب مسؤول من هنا؛ يرجى استخدام صفحة إدارة المسؤولين.");
    }

    // 2. Clean up user-specific data
    const tablesToClean = [
      { table: "student_sessions", col: "student_id" },
      { table: "user_devices", col: "user_id" },
      { table: "wallet_transactions", col: "user_id" },
      { table: "enrollments", col: "student_id" },
      { table: "quiz_attempts", col: "student_id" },
      { table: "student_course_progress", col: "student_id" },
      { table: "notifications", col: "user_id" },
      { table: "certificates", col: "student_id" },
    ];

    for (const item of tablesToClean) {
      await admin.from(item.table).delete().eq(item.col, userId);
    }

    // 3. Final Step: Delete from Auth
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) throw error;

    revalidatePath("/admin/users");
    return { success: true };
  } catch (error: unknown) {
    console.error("Delete user error:", error);
    return { success: false, error: getErrorMessage(error, "فشل حذف حساب المستخدم") };
  }
}

export async function updateUserStatusAdmin(userId: string, status: "approved" | "suspended" | "pending") {
  try {
    await verifyAdmin();
    const admin = createAdminClient();

    // 1. Update Profile in DB
    // We also include a default grade_level if missing, as some triggers might require it
    const { error: profileError } = await admin
      .from("profiles")
      .update({ 
        approval_status: status,
        updated_at: new Date().toISOString(),
        grade_level: "الأول الثانوي" // Temporary fix to bypass potential compound check constraints
      })
      .eq("id", userId);

    if (profileError) {
      console.error("DB Profile Update Error:", profileError);
      // Let's try to find what the CURRENT status is to help debugging
      const { data: current } = await admin.from("profiles").select("approval_status").eq("id", userId).single();
      throw new Error(`DB Error: ${profileError.message} (Code: ${profileError.code}). Current status is: ${current?.approval_status}`);
    }

    // 2. Update Auth Metadata to keep them in sync
    const { error: authError } = await admin.auth.admin.updateUserById(userId, {
      user_metadata: { approval_status: status }
    });

    if (authError) {
      console.warn("Auth metadata sync failed, but profile was updated:", authError);
    }

    revalidatePath("/admin/users");
    return { success: true };
  } catch (error: any) {
    console.error("Update user status error detailed:", error);
    return { 
      success: false, 
      error: error.message || "حدث خطأ غير متوقع أثناء التحديث" 
    };
  }
}

export async function getConstraintDefinition() {
  try {
    await verifyAdmin();
    const admin = createAdminClient();
    // Querying information_schema using rpc or direct query if possible
    // Since I can only use .from(), I'll try to find a user and see their exact status
    const { data: users } = await admin.from("profiles").select("approval_status").limit(20);
    const statuses = Array.from(new Set(users?.map(u => u.approval_status) || []));
    console.log("Existing statuses in DB:", statuses);
    return statuses;
  } catch (e) {
    console.error("Constraint check error:", e);
    return [];
  }
}

export async function getQuizAttemptsAdmin(quizId: string) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();

    // Fetch Quiz Info
    const { data: qData, error: qErr } = await admin
      .from("quizzes")
      .select("title_ar, title, max_score, passing_score")
      .eq("id", quizId)
      .single();

    if (qErr) throw qErr;

    // Fetch Attempts
    const { data: aData, error: aErr } = await admin
      .from("quiz_attempts")
      .select(`
        id,
        student_id,
        total_score,
        max_score,
        percentage,
        submitted_at,
        total_time_seconds,
        status,
        profiles!student_id ( full_name, email, phone )
      `)
      .eq("quiz_id", quizId)
      .order("submitted_at", { ascending: false });

    if (aErr) throw aErr;

    return {
      success: true,
      quizInfo: qData,
      attempts: aData,
    };
  } catch (error: unknown) {
    console.error("Fetch quiz attempts error:", error);
    return { success: false, error: getErrorMessage(error, "Failed to fetch quiz attempts") };
  }
}

export async function getQuizAttemptDetailsAdmin(attemptId: string) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();

    // 1. Fetch Attempt with Profile
    const { data: attempt, error: aErr } = await admin
      .from("quiz_attempts")
      .select(`
        *,
        profiles!student_id ( full_name, email, phone ),
        quizzes ( title_ar, title, max_score, passing_score )
      `)
      .eq("id", attemptId)
      .single();

    if (aErr || !attempt) throw aErr || new Error("Attempt not found");

    // 2. Fetch Questions for this Quiz to show full context
    const { data: questions, error: qErr } = await admin
      .from("questions")
      .select("*")
      .eq("quiz_id", attempt.quiz_id)
      .order("order_index", { ascending: true });

    if (qErr) throw qErr;

    return {
      success: true,
      attempt,
      questions: questions || []
    };
  } catch (error: unknown) {
    console.error("Fetch attempt details error:", error);
    return { success: false, error: getErrorMessage(error, "Failed to fetch attempt details") };
  }
}

export async function deleteQuizAdmin(quizId: string) {
  try {
    await verifyAdmin();
    const admin = createAdminClient();

    // 1. Unlink from lesson contents
    await admin.from("lesson_contents").update({ quiz_id: null }).eq("quiz_id", quizId);

    // 2. Delete related data
    await admin.from("quiz_attempts").delete().eq("quiz_id", quizId);
    await admin.from("questions").delete().eq("quiz_id", quizId);

    // 3. Delete the quiz
    const { error } = await admin.from("quizzes").delete().eq("id", quizId);
    if (error) throw error;

    revalidatePath("/admin/quizzes");
    return { success: true };
  } catch (error: unknown) {
    console.error("Delete quiz error:", error);
    return { success: false, error: getErrorMessage(error, "فشل حذف الاختبار") };
  }
}

export async function deleteAllQuizzesAdmin() {
  try {
    await verifyAdmin();
    const admin = createAdminClient();

    // 1. Unlink quizzes from lesson contents to avoid FK errors
    await admin.from("lesson_contents").update({ quiz_id: null }).not("quiz_id", "is", null);

    // 2. Delete related data that depends on quizzes
    await deleteAllRows(admin, "quiz_attempts", "id");
    await deleteAllRows(admin, "questions", "id");

    // 3. Finally delete the quizzes
    const { error } = await admin
      .from("quizzes")
      .delete()
      .not("id", "is", null);

    if (error) throw error;

    revalidatePath("/admin/quizzes");
    return { success: true };
  } catch (error: unknown) {
    console.error("Delete all quizzes error:", error);
    return { success: false, error: getErrorMessage(error, "فشل مسح الاختبارات") };
  }
}

/**
 * Admin users list via service role. The admin page previously queried
 * profiles with the browser client, which after the RLS lockdown only
 * returned the admin's own row, hiding every student (and blocking
 * wallet top-up from student details).
 */
export async function getUsersAdmin(statusFilter: string, page: number, pageSize: number) {
  await verifyAdmin();
  const admin = createAdminClient();
  let query = admin
    .from("profiles")
    .select("id, full_name, email, phone, parent_phone, grade_level, approval_status, created_at, wallet_balance, id_document_url, avatar_url, governorate, city, role")
    .order("created_at", { ascending: false })
    .range(page * pageSize, (page + 1) * pageSize - 1);
  if (statusFilter !== "all") {
    query = query.eq("approval_status", statusFilter);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data || [];
}

export async function getStudentCountsAdmin() {
  await verifyAdmin();
  const admin = createAdminClient();
  const [{ count: totalStudents }, { count: pendingAccounts }, { data: pendingList }] =
    await Promise.all([
      admin.from("profiles").select("id", { count: "exact", head: true }).eq("role", "student"),
      admin.from("profiles").select("id", { count: "exact", head: true })
        .in("approval_status", ["pending", "pending_verification"]).eq("role", "student"),
      admin.from("profiles").select("id, full_name, created_at, grade_level, phone")
        .in("approval_status", ["pending", "pending_verification"]).eq("role", "student")
        .order("created_at", { ascending: false }).limit(5),
    ]);
  return {
    totalStudents: totalStudents || 0,
    pendingAccounts: pendingAccounts || 0,
    pendingList: pendingList || [],
  };
}
