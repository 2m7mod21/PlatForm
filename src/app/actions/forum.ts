"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { invalidateForumCachePattern } from "@/app/actions/forum-feed";

function isMissingColumnError(error: { message?: string; code?: string } | null) {
  const message = error?.message?.toLowerCase() || "";
  return message.includes("column") || error?.code === "PGRST204";
}

function encodeReplyContent(content: string, audioUrl?: string | null) {
  const normalizedContent = content.trim();

  if (audioUrl && normalizedContent) {
    return `[[audio:${audioUrl}]]\n${normalizedContent}`;
  }

  if (audioUrl) {
    return `[[audio:${audioUrl}]]`;
  }

  return normalizedContent;
}

async function insertNotificationSafe(payload: {
  user_id: string;
  type: string;
  title_ar: string;
  body_ar: string;
  action_url: string;
  metadata: Record<string, unknown>;
}) {
  const supabase = await createClient();
  const { error } = await supabase.from("notifications").insert(payload);

  if (error) {
    const message = error.message?.toLowerCase() || "";
    const missingNotificationsTable =
      message.includes("notifications") && (message.includes("does not exist") || message.includes("not find"));

    if (!missingNotificationsTable) {
      console.warn("[forum] notification insert skipped:", error.message);
    }
  }
}

async function notifyQuestionOwner(questionId: string, title: string, body: string, actionUrl: string) {
  const supabase = await createClient();

  const { data: question } = await supabase.from("forum_questions").select("user_id").eq("id", questionId).single();

  if (!question?.user_id) {
    return;
  }

  await insertNotificationSafe({
    user_id: question.user_id,
    type: "support_reply",
    title_ar: title,
    body_ar: body,
    action_url: actionUrl,
    metadata: {
      source: "forum",
      question_id: questionId,
    },
  });
}

export async function createQuestion(formData: {
  title: string;
  content: string;
  category_id?: string | null;
  tags: string[];
  image_url?: string | null;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "User not authenticated" };
  }

  const { data: profile } = await supabase.from("profiles").select("grade_level").eq("id", user.id).maybeSingle();

  const baseQuestionPayload = {
    user_id: user.id,
    title: formData.title,
    content: formData.content,
    category_id: formData.category_id || null,
    status: "approved",
  };

  let questionInsert = await supabase
    .from("forum_questions")
    .insert({
      ...baseQuestionPayload,
      image_url: formData.image_url || null,
      grade_level: profile?.grade_level || null,
    })
    .select()
    .single();

  if (questionInsert.error && isMissingColumnError(questionInsert.error)) {
    questionInsert = await supabase
      .from("forum_questions")
      .insert({
        ...baseQuestionPayload,
        image_url: formData.image_url || null,
      })
      .select()
      .single();
  }

  if (questionInsert.error && isMissingColumnError(questionInsert.error)) {
    questionInsert = await supabase.from("forum_questions").insert(baseQuestionPayload).select().single();
  }

  const { data: question, error: questionError } = questionInsert;

  if (questionError) {
    return { error: questionError.message };
  }

  if (formData.tags?.length) {
    const { data: existingTags } = await supabase.from("forum_tags").select("id, name").in("name", formData.tags);
    const tagIds = existingTags?.map((tag) => tag.id) || [];

    if (tagIds.length > 0) {
      await supabase.from("forum_question_tags").insert(
        tagIds.map((tagId) => ({
          question_id: question.id,
          tag_id: tagId,
        })),
      );
    }
  }

  await insertNotificationSafe({
    user_id: user.id,
    type: "study_reminder",
    title_ar: "تم استلام سؤالك في المنتدى",
    body_ar: "سيراجعه فريق الإدارة وسيظهر الرد داخل صفحة السؤال فور إضافته.",
    action_url: `/forum/${question.id}`,
    metadata: {
      source: "forum",
      question_id: question.id,
    },
  });

  revalidatePath("/forum");
  revalidatePath(`/forum/${question.id}`);
  revalidatePath("/admin/forum/questions");
  void invalidateForumCachePattern();

  return { success: true, questionId: question.id };
}

export async function submitAnswer(formData: {
  question_id: string;
  content: string;
  audio_url?: string | null;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "User not authenticated" };
  }

  const [{ data: profile }, { data: question }] = await Promise.all([
    supabase.from("profiles").select("role, full_name").eq("id", user.id).single(),
    supabase.from("forum_questions").select("id, user_id").eq("id", formData.question_id).single(),
  ]);

  const isAdmin = Boolean(profile && ["admin", "super_admin"].includes(profile.role));
  const isQuestionOwner = Boolean(question?.user_id && question.user_id === user.id);

  if (!isAdmin && !isQuestionOwner) {
    return { error: "غير مسموح لك بالرد على هذا السؤال" };
  }

  const payloadContent = encodeReplyContent(formData.content, formData.audio_url);
  if (!payloadContent.trim()) {
    return { error: "اكتب الرد أولًا أو أضف تسجيلًا صوتيًا" };
  }

  const { error } = await supabase.from("forum_answers").insert({
    question_id: formData.question_id,
    user_id: user.id,
    content: payloadContent,
    is_ai_generated: false,
  });

  if (error) {
    return { error: error.message };
  }

  if (isAdmin) {
    await notifyQuestionOwner(
      formData.question_id,
      "تمت إضافة رد من الإدارة",
      "يوجد الآن رد جديد من الإدارة على سؤالك داخل المنتدى.",
      `/forum/${formData.question_id}`,
    );
  } else {
    const { data: adminProfiles } = await supabase.from("profiles").select("id").in("role", ["admin", "super_admin"]);

    await Promise.all(
      (adminProfiles || []).map((adminProfile) =>
        insertNotificationSafe({
          user_id: adminProfile.id,
          type: "support_reply",
          title_ar: "رد جديد من الطالب داخل المنتدى",
          body_ar: "الطالب أضاف متابعة جديدة على سؤال داخل المنتدى.",
          action_url: "/admin/forum/questions",
          metadata: {
            source: "forum",
            question_id: formData.question_id,
            from_student: true,
          },
        }),
      ),
    );
  }

  revalidatePath(`/forum/${formData.question_id}`);
  revalidatePath("/forum");
  revalidatePath("/admin/forum/questions");
  void invalidateForumCachePattern();

  return { success: true };
}

export async function vote(targetId: string, targetType: "question" | "answer", voteType: 1 | -1) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "User not authenticated" };
  }

  const voteData: Record<string, string | number> = {
    user_id: user.id,
    vote_type: voteType,
  };

  if (targetType === "question") {
    voteData.question_id = targetId;
  } else {
    voteData.answer_id = targetId;
  }

  const { error } = await supabase.from("forum_votes").upsert(voteData);

  if (error) {
    return { error: error.message };
  }

  void invalidateForumCachePattern();
  return { success: true };
}

export async function toggleQuestionLike(questionId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "User not authenticated" };
  }

  const { data: existingVote, error: existingVoteError } = await supabase
    .from("forum_votes")
    .select("id, vote_type")
    .eq("question_id", questionId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (existingVoteError) {
    return { error: existingVoteError.message };
  }

  if (existingVote?.id) {
    const { error: deleteError } = await supabase.from("forum_votes").delete().eq("id", existingVote.id);

    if (deleteError) {
      return { error: deleteError.message };
    }

    revalidatePath("/forum");
    revalidatePath(`/forum/${questionId}`);
    void invalidateForumCachePattern();
    return { success: true, liked: false };
  }

  const { error: insertError } = await supabase.from("forum_votes").insert({
    user_id: user.id,
    question_id: questionId,
    vote_type: 1,
  });

  if (insertError) {
    return { error: insertError.message };
  }

  revalidatePath("/forum");
  revalidatePath(`/forum/${questionId}`);
  void invalidateForumCachePattern();
  return { success: true, liked: true };
}

export async function markAcceptedAnswer(questionId: string, answerId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "User not authenticated" };
  }

  const { data: question } = await supabase.from("forum_questions").select("user_id").eq("id", questionId).single();

  if (question?.user_id !== user.id) {
    return { error: "Only question owner can accept an answer" };
  }

  await supabase.from("forum_answers").update({ is_accepted: false }).eq("question_id", questionId);

  const { error } = await supabase.from("forum_answers").update({ is_accepted: true }).eq("id", answerId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/forum/${questionId}`);
  void invalidateForumCachePattern();
  return { success: true };
}
